import { NextResponse } from "next/server";
import { db, eq, schema } from "@serialanime/db";
import { parsePositiveInt } from "@/lib/core/http";
import {
  pickAnimeThemeForEpisode,
  pickJikanThemeForEpisode,
  type AnimeThemeEntryLike,
  type PlayerSegmentsPayload,
  type TimeSegment,
  type VerifiedSong,
} from "@/lib/player/segments";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Bölümün doğrulanmış intro/outro zaman aralıkları ve bölümle eşleşen açılış/kapanış müziği.
 *
 * Önemli teknik not: Bu uç nokta ses parmak izi (audio fingerprinting) YAPMAZ.
 * - Zaman aralıkları: AniSkip v2 (`op` ve `ed`, MAL kimliğiyle, anahtarsız).
 * - Müzik bilgileri (yalnızca doğrulanmış MAL kimliği + bölüm aralığı eşleşmesiyle):
 *   1) MyAnimeList API v2 (`opening_themes`, `ending_themes` — `MAL_CLIENT_ID` tanımlıysa)
 *   2) AnimeThemes API (`filter[has]=resources&filter[site]=MyAnimeList&filter[external_id]`)
 *   3) Jikan API v4 (`/anime/{malId}/themes`)
 *
 * Doğrulanmış eşleşme yoksa `null` döner; başlık aramasından tahminî/uydurma sonuç üretilmez.
 */

const CACHE_TTL_MS = 6 * 60 * 60_000;
const MISS_TTL_MS = 10 * 60_000;
const FETCH_TIMEOUT_MS = 6_000;
const USER_AGENT = "serialanime-player/1.0";

const cache = new Map<string, { at: number; value: PlayerSegmentsPayload }>();

const EMPTY_PAYLOAD: PlayerSegmentsPayload = {
  intro: null,
  outro: null,
  song: null,
  introSong: null,
  outroSong: null,
};

function introResponse(value: PlayerSegmentsPayload) {
  const hasAnySong = Boolean(value.introSong || value.outroSong);
  const hasAnySegment = Boolean(value.intro || value.outro);
  const complete = hasAnySegment && hasAnySong;
  return NextResponse.json(value, {
    headers: {
      "Cache-Control": complete
        ? "public, s-maxage=21600, stale-while-revalidate=86400"
        : "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

function normalizeSegment(
  item: { interval?: { startTime?: number; endTime?: number } } | undefined,
): TimeSegment | null {
  const start = item?.interval?.startTime;
  const end = item?.interval?.endTime;
  if (typeof start !== "number" || typeof end !== "number") return null;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start < 5) return null;
  return {
    start: Math.max(0, Math.round(start * 10) / 10),
    end: Math.round(end * 10) / 10,
  };
}

async function fetchAniSkipSegments(
  malId: number,
  episode: number,
): Promise<{ intro: TimeSegment | null; outro: TimeSegment | null }> {
  const url = `https://api.aniskip.com/v2/skip-times/${malId}/${episode}?types=op&types=ed&episodeLength=0`;
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return { intro: null, outro: null };
    const data = (await response.json()) as {
      found?: boolean;
      results?: { skipType?: string; interval?: { startTime?: number; endTime?: number } }[];
    };
    if (!data.found || !Array.isArray(data.results)) return { intro: null, outro: null };

    const op = data.results.find((item) => item.skipType === "op" && item.interval);
    const ed = data.results.find((item) => item.skipType === "ed" && item.interval);

    return {
      intro: normalizeSegment(op),
      outro: normalizeSegment(ed),
    };
  } catch {
    return { intro: null, outro: null };
  }
}

async function getJson(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": USER_AGENT, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

interface VerifiedThemePair {
  introSong: VerifiedSong | null;
  outroSong: VerifiedSong | null;
}

async function fetchFromMalApi(malId: number, episode: number): Promise<VerifiedThemePair | null> {
  const clientId = process.env.MAL_CLIENT_ID?.trim();
  if (!clientId) return null;

  const data = (await getJson(
    `https://api.myanimelist.net/v2/anime/${malId}?fields=opening_themes,ending_themes`,
    { "X-MAL-CLIENT-ID": clientId },
  )) as {
    opening_themes?: { text?: string }[];
    ending_themes?: { text?: string }[];
  } | null;

  if (!data) return null;
  const introSong = pickJikanThemeForEpisode(
    (data.opening_themes ?? []).map((item) => item.text ?? ""),
    episode,
  );
  const outroSong = pickJikanThemeForEpisode(
    (data.ending_themes ?? []).map((item) => item.text ?? ""),
    episode,
  );
  if (!introSong && !outroSong) return null;
  return { introSong, outroSong };
}

async function fetchFromAnimeThemesMal(
  malId: number,
  episode: number,
): Promise<VerifiedThemePair | null> {
  const url = `https://api.animethemes.moe/anime?filter%5Bhas%5D=resources&filter%5Bsite%5D=MyAnimeList&filter%5Bexternal_id%5D=${malId}&include=animethemes.song.artists,animethemes.animethemeentries`;
  const data = (await getJson(url)) as {
    anime?: { animethemes?: AnimeThemeEntryLike[] }[];
  } | null;

  const themes = data?.anime?.[0]?.animethemes;
  if (!Array.isArray(themes)) return null;

  const introSong = pickAnimeThemeForEpisode(themes, "OP", episode);
  const outroSong = pickAnimeThemeForEpisode(themes, "ED", episode);
  if (!introSong && !outroSong) return null;
  return { introSong, outroSong };
}

async function fetchFromJikan(malId: number, episode: number): Promise<VerifiedThemePair | null> {
  const data = (await getJson(`https://api.jikan.moe/v4/anime/${malId}/themes`, undefined, 5_000)) as {
    data?: { openings?: unknown; endings?: unknown };
  } | null;

  if (!data?.data) return null;
  const introSong = pickJikanThemeForEpisode(data.data.openings, episode);
  const outroSong = pickJikanThemeForEpisode(data.data.endings, episode);
  if (!introSong && !outroSong) return null;
  return { introSong, outroSong };
}

/**
 * Doğrulanmış kaynaklar paralel sorgulanır; yalnızca kesin MAL ID + bölüm aralığı eşleşmesi
 * kabul edilir. İsimle tahminî arama yapılmaz.
 */
async function fetchVerifiedThemes(malId: number, episode: number): Promise<VerifiedThemePair> {
  const [malRes, animeThemesRes, jikanRes] = await Promise.all([
    fetchFromMalApi(malId, episode).catch(() => null),
    fetchFromAnimeThemesMal(malId, episode).catch(() => null),
    fetchFromJikan(malId, episode).catch(() => null),
  ]);

  // AnimeThemes sanatçı/başlık verisi yapılandırılmış JSON'dan geldiği için önceliklidir.
  const introSong =
    animeThemesRes?.introSong ?? malRes?.introSong ?? jikanRes?.introSong ?? null;
  const outroSong =
    animeThemesRes?.outroSong ?? malRes?.outroSong ?? jikanRes?.outroSong ?? null;

  return { introSong, outroSong };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), 5000);
  if (animeId === null || episode === null) return introResponse(EMPTY_PAYLOAD);

  const key = `${animeId}:${episode}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return introResponse(hit.value);

  const rows = await db
    .select({
      malId: schema.anime.malId,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const malId = rows[0]?.malId ?? null;
  if (!malId) {
    cache.set(key, { at: Date.now() - (CACHE_TTL_MS - MISS_TTL_MS), value: EMPTY_PAYLOAD });
    return introResponse(EMPTY_PAYLOAD);
  }

  const [segments, themes] = await Promise.all([
    fetchAniSkipSegments(malId, episode),
    fetchVerifiedThemes(malId, episode),
  ]);

  const value: PlayerSegmentsPayload = {
    intro: segments.intro,
    outro: segments.outro,
    song: themes.introSong,
    introSong: themes.introSong,
    outroSong: themes.outroSong,
  };

  const complete = Boolean((value.intro || value.outro) && (value.introSong || value.outroSong));
  const ttl = complete ? CACHE_TTL_MS : MISS_TTL_MS;
  if (cache.size >= 500) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now() - (CACHE_TTL_MS - ttl), value });

  return introResponse(value);
}
