import { db, eq, schema } from "@serialanime/db";
import { jsonOk, parsePositiveInt } from "@/lib/core/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Bölümün intro (opening) aralığı ve intro şarkısı.
 *
 * - Aralık: AniSkip (https://api.aniskip.com) — MAL kimliğiyle, anahtarsız.
 * - Şarkı: Jikan (MAL) `opening_themes` alanı; Spotify'da arama bağlantısı üretilir.
 *
 * Sonuçlar süreç içinde önbelleklenir: aynı bölüm için dış servislere tekrar gidilmez.
 */

const CACHE_TTL_MS = 6 * 60 * 60_000;
const FETCH_TIMEOUT_MS = 6_000;

interface IntroPayload {
  intro: { start: number; end: number } | null;
  song: { title: string; spotifyUrl: string } | null;
}

const cache = new Map<string, { at: number; value: IntroPayload }>();

function spotifyUrl(theme: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(theme)}`;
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

async function fetchOpeningTheme(malId: number): Promise<string | null> {
  try {
    const response = await fetch(`https://api.jikan.moe/v4/anime/${malId}`, {
      headers: { accept: "application/json", "user-agent": "serialanime-player" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { data?: { opening_themes?: { theme?: string }[] } };
    const first = data.data?.opening_themes?.[0]?.theme;
    return typeof first === "string" && first.trim() ? first.trim().slice(0, 160) : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), 5000);
  if (animeId === null || episode === null) return jsonOk({ intro: null, song: null } satisfies IntroPayload);

  const key = `${animeId}:${episode}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return jsonOk(hit.value);

  const rows = await db
    .select({ malId: schema.anime.malId, anilistId: schema.anime.anilistId })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const malId = rows[0]?.malId ?? null;
  if (!malId) {
    const empty: IntroPayload = { intro: null, song: null };
    cache.set(key, { at: Date.now(), value: empty });
    return jsonOk(empty);
  }

  const [intro, theme] = await Promise.all([fetchAniSkip(malId, episode), fetchOpeningTheme(malId)]);
  const value: IntroPayload = {
    intro,
    song: theme ? { title: theme, spotifyUrl: spotifyUrl(theme) } : null,
  };
  cache.set(key, { at: Date.now(), value });
  return jsonOk(value);
}
