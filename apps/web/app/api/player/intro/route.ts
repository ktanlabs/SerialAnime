import { NextResponse } from "next/server";
import { db, eq, schema } from "@serialanime/db";
import { parsePositiveInt } from "@/lib/core/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Bölümün intro (opening) aralığı ve intro şarkısı.
 *
 * - Aralık: AniSkip (https://api.aniskip.com) — MAL kimliğiyle, anahtarsız.
 * - Şarkı: Jikan'ın `/anime/{id}/themes` uç noktası (MAL açılış şarkıları), yedekler:
 *   Jikan eski `opening_themes` alanı ve AnimeThemes (MAL kimliği + başlık araması).
 *
 * Sonuçlar süreç içinde önbelleklenir ve CDN'e `s-maxage` ile verilir: aynı bölüm için dış
 * servislere tekrar gidilmez, siteye yük binmez.
 */

const CACHE_TTL_MS = 6 * 60 * 60_000;
/** Şarkı/intro bulunamadıysa kısa süre önbelleklenir: dış servis kesintisi kalıcı sanılmasın. */
const MISS_TTL_MS = 15 * 60_000;
const FETCH_TIMEOUT_MS = 6_000;

interface IntroPayload {
  intro: { start: number; end: number } | null;
  song: { title: string; artist?: string | null; album?: string | null; spotifyUrl: string } | null;
}

const cache = new Map<string, { at: number; value: IntroPayload }>();

function spotifyUrl(theme: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(theme)}`;
}

function introResponse(value: IntroPayload) {
  const complete = Boolean(value.song && value.intro);
  return NextResponse.json(value, {
    headers: {
      "Cache-Control": complete
        ? "public, s-maxage=21600, stale-while-revalidate=86400"
        : "public, s-maxage=600, stale-while-revalidate=600",
    },
  });
}

async function fetchAniSkip(malId: number, episode: number): Promise<{ start: number; end: number } | null> {
  const url = `https://api.aniskip.com/v2/skip-times/${malId}/${episode}?types=op&episodeLength=0`;
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "serialanime-player" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      found?: boolean;
      results?: { skipType?: string; interval?: { startTime?: number; endTime?: number } }[];
    };
    if (!data.found || !Array.isArray(data.results)) return null;
    const op = data.results.find((item) => item.skipType === "op" && item.interval);
    const start = op?.interval?.startTime;
    const end = op?.interval?.endTime;
    if (typeof start !== "number" || typeof end !== "number" || end - start < 5) return null;
    return { start: Math.max(0, Math.round(start * 10) / 10), end: Math.round(end * 10) / 10 };
  } catch {
    return null;
  }
}

async function getJson(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS,
  report?: (status: string) => void,
): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "serialanime-player" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    report?.(String(response.status));
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch (error) {
    report?.(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "error");
    return null;
  }
}

/** MAL tema dizeleri "the WORLD by Nightmare (eps 1-19)" gibi gelir: bölüm aralığı atılır. */
function cleanTheme(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/\s*\((?:ep|eps|episode|episodes)\b[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, 160) : null;
}

/** `["a by b", …]` ya da `[{ theme: "a by b" }, …]` biçimlerinin ilkini döndürür. */
function firstTheme(entries: unknown): string | null {
  if (!Array.isArray(entries)) return null;
  for (const entry of entries) {
    const raw =
      typeof entry === "string"
        ? entry
        : entry && typeof entry === "object"
          ? (entry as { theme?: unknown }).theme
          : null;
    const theme = cleanTheme(raw);
    if (theme) return theme;
  }
  return null;
}

interface AnimeThemesAnime {
  animethemes?: {
    type?: string;
    sequence?: number;
    song?: { title?: string; artists?: { name?: string }[]; albums?: { name?: string }[] };
  }[];
}

function firstOpeningFromAnimeThemes(anime: AnimeThemesAnime | undefined): { title: string; artist?: string | null; album?: string | null } | null {
  const list = anime?.animethemes ?? [];
  const opening = list
    .filter((entry) => entry.type === "OP")
    .sort((left, right) => (left.sequence ?? 0) - (right.sequence ?? 0))[0];
  const title = cleanTheme(opening?.song?.title);
  if (!title) return null;
  const artist = opening?.song?.artists?.map((item) => item.name).filter(Boolean).join(", ") || null;
  const album = opening?.song?.albums?.map((item) => item.name).filter(Boolean)[0] || null;
  return { title, artist, album };
}

async function themeFromJikan(malId: number, report?: (status: string) => void): Promise<string | null> {
  const data = (await getJson(`https://api.jikan.moe/v4/anime/${malId}/themes`, 5_000, report)) as
    | { data?: { openings?: unknown } }
    | null;
  return firstTheme(data?.data?.openings);
}

async function themeFromJikanLegacy(malId: number): Promise<string | null> {
  const data = (await getJson(`https://api.jikan.moe/v4/anime/${malId}`)) as
    | { data?: { opening_themes?: unknown } }
    | null;
  return firstTheme(data?.data?.opening_themes);
}

async function themeFromAnimeThemesMal(malId: number, report?: (status: string) => void): Promise<{ title: string; artist?: string | null; album?: string | null } | null> {
  const data = (await getJson(
    `https://api.animethemes.moe/anime?filter%5Bmal_id%5D=${malId}&include=animethemes.song`,
    FETCH_TIMEOUT_MS,
    report,
  )) as { anime?: AnimeThemesAnime[] } | null;
  return firstOpeningFromAnimeThemes(data?.anime?.[0]);
}

async function themeFromAnimeThemesSearch(titles: string[]): Promise<{ title: string; artist?: string | null; album?: string | null } | null> {
  for (const title of titles.slice(0, 3)) {
    const search = (await getJson(`https://api.animethemes.moe/search?q=${encodeURIComponent(title)}`)) as
      | { search?: { anime?: { slug?: string }[] } }
      | null;
    const slug = search?.search?.anime?.[0]?.slug;
    if (!slug) continue;
    const detail = (await getJson(
      `https://api.animethemes.moe/anime/${encodeURIComponent(slug)}?include=animethemes.song`,
    )) as { anime?: AnimeThemesAnime | AnimeThemesAnime[] } | null;
    const anime = Array.isArray(detail?.anime) ? detail?.anime[0] : detail?.anime;
    const theme = firstOpeningFromAnimeThemes(anime);
    if (theme) return theme;
  }
  return null;
}

interface ThemeTrace {
  step: string;
  theme: string | null;
  /** `?debug=1` için: son HTTP kodu ya da timeout/error. */
  status?: string;
}

/**
 * Tüm kaynaklar AYNI ANDA denenir; ilk (tercih sırasına göre) bulunan şarkı döner. Sırayla denemek
 * erişilemeyen bir servis yüzünden intro yanıtını 20 saniyeye kadar geciktiriyordu.
 */
async function fetchOpeningTheme(
  malId: number,
  titles: string[],
  trace?: ThemeTrace[],
): Promise<{ title: string; artist?: string | null; album?: string | null } | null> {
  const steps: {
    step: string;
    run: (report: (status: string) => void) => Promise<{ title: string; artist?: string | null; album?: string | null } | null>;
  }[] = [
    { step: "jikan-themes", run: (report) => themeFromJikan(malId, report).then((theme) => (theme ? { title: theme } : null)) },
    { step: "jikan-legacy", run: () => themeFromJikanLegacy(malId).then((theme) => (theme ? { title: theme } : null)) },
    { step: "animethemes-mal", run: (report) => themeFromAnimeThemesMal(malId, report) },
    { step: "animethemes-search", run: () => themeFromAnimeThemesSearch(titles) },
  ];
  const results = await Promise.all(
    steps.map(async ({ step, run }) => {
      const statuses: string[] = [];
      const theme = await run((status) => statuses.push(status)).catch(() => null);
      trace?.push({ step, theme: theme?.title ?? null, status: statuses.join(",") || undefined });
      return theme;
    }),
  );
  return results.find((theme) => Boolean(theme?.title)) ?? null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), 5000);
  if (animeId === null || episode === null) return introResponse({ intro: null, song: null });

  const debug = url.searchParams.get("debug") === "1";
  const key = `${animeId}:${episode}`;
  const hit = cache.get(key);
  if (!debug && hit && Date.now() - hit.at < CACHE_TTL_MS) return introResponse(hit.value);

  const rows = await db
    .select({
      malId: schema.anime.malId,
      titleRomaji: schema.anime.titleRomaji,
      titleEnglish: schema.anime.titleEnglish,
      displayTitle: schema.anime.displayTitle,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const malId = rows[0]?.malId ?? null;
  if (!malId) {
    const empty: IntroPayload = { intro: null, song: null };
    cache.set(key, { at: Date.now(), value: empty });
    return introResponse(empty);
  }

  const titles = [rows[0]?.titleRomaji, rows[0]?.titleEnglish, rows[0]?.displayTitle].filter(
    (title): title is string => typeof title === "string" && title.trim() !== "",
  );

  const trace: ThemeTrace[] = [];
  const [intro, theme] = await Promise.all([
    fetchAniSkip(malId, episode),
    fetchOpeningTheme(malId, titles, debug ? trace : undefined),
  ]);
  const value: IntroPayload = {
    intro,
    song: theme
      ? {
          title: theme.title,
          artist: theme.artist ?? null,
          album: theme.album ?? null,
          spotifyUrl: spotifyUrl(theme.title),
        }
      : null,
  };
  // Eksik veri daha kısa süre önbelleklenir; tam veri 6 saat kalır.
  const ttl = value.song && value.intro ? CACHE_TTL_MS : MISS_TTL_MS;
  cache.set(key, { at: Date.now() - (CACHE_TTL_MS - ttl), value });
  if (debug) {
    return NextResponse.json({ ...value, malId, titles, trace }, { headers: { "Cache-Control": "no-store" } });
  }
  return introResponse(value);
}
