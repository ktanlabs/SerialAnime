import "server-only";

import type { PlayerCachedSource } from "@serialanime/db";
import { searchQueries, seasonOf, titleScore } from "@/lib/player/fast-source";

/**
 * Anilibria (anilibria.top) katmanı — altyazısız yabancı yedek kaynak.
 *
 * Türkçe kaynak (ewgsta, turkanime) bulunamazsa devreye girer. Açık JSON API'si var, tarayıcı
 * gerektirmez:
 *
 *   GET /api/v1/app/search/releases?query=<başlık>   -> aday kayıtlar (name.english, alias)
 *   GET /api/v1/anime/releases/<id>                  -> bölüm listesi (ordinal + hls_480/720/1080)
 *
 * HLS listesi düz medya listesidir (mutlak `.ts` adresleri, anahtar yok). Parça adresi istek
 * anında imzalı CDN adresine 302 yönlenir; medya proxy'si yönlendirmeyi izler (15 Aralık 2026,
 * ölçüldü: liste 200, parça 302 → 200 `video/mp2t`, `accept-ranges: bytes`).
 *
 * Dublaj Rusçadır; altyazı gömülü değildir. Oynatıcı yabancı kaynakta Türkçe altyazıyı ayrıca
 * arar. İçerik Rusya dışında engelliyse (`is_blocked_by_geo`) kayıt atlanır.
 */

/** Önbellek satırında görünen sağlayıcı adı. */
export const ANILIBRIA_PROVIDER = "anilibria";

/** HLS listesi adresi kalıcıdır (parça imzası her istekte yeniden üretilir); yine de 24 saat. */
export const ANILIBRIA_TTL_MS = 24 * 60 * 60_000;

const DEFAULT_BASE_URL = "https://anilibria.top";
const TIMEOUT_MS = 6_000;
const MIN_SCORE = 0.45;
const MAX_QUERIES = 4;
const MAX_CANDIDATES = 2;
const RELEASE_TTL_MS = 5 * 60_000;
const RELEASE_CACHE_LIMIT = 20;
/**
 * API, tarayıcı olmayan User-Agent'ı Cloudflare bot kontrolünde 403 ile reddediyor.
 */
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface AnilibriaCandidate {
  id: number;
  title: string;
  score: number;
}

export interface AnilibriaEpisode {
  provider: string;
  title: string;
  score: number;
  sources: PlayerCachedSource[];
  ttlMs: number;
}

interface RawRelease {
  id?: unknown;
  alias?: unknown;
  name?: { main?: unknown; english?: unknown } | null;
  is_blocked_by_geo?: unknown;
  is_blocked_by_copyrights?: unknown;
}

interface RawEpisode {
  ordinal?: unknown;
  hls_480?: unknown;
  hls_720?: unknown;
  hls_1080?: unknown;
}

/** Katman açık mı. `PLAYER_ANILIBRIA=0` ile kapatılır. */
export function anilibriaEnabled(): boolean {
  const flag = process.env.PLAYER_ANILIBRIA?.trim().toLowerCase();
  return flag !== "0" && flag !== "off" && flag !== "false";
}

function baseUrl(): string {
  const configured = process.env.PLAYER_ANILIBRIA_URL?.trim();
  return (configured && configured.startsWith("https://") ? configured : DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${baseUrl()}${path}`, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    void response?.body?.cancel().catch(() => undefined);
    return null;
  }
  return response.json().catch(() => null);
}

/** Kaydın karşılaştırılabilir adları: İngilizce ad, Rusça ad, romanize takma ad. */
export function anilibriaLabels(release: RawRelease): string[] {
  const labels: string[] = [];
  const english = release.name?.english;
  const main = release.name?.main;
  if (typeof english === "string" && english.trim() !== "") labels.push(english.trim());
  if (typeof main === "string" && main.trim() !== "") labels.push(main.trim());
  if (typeof release.alias === "string" && release.alias.trim() !== "") {
    labels.push(release.alias.trim().replaceAll("-", " "));
  }
  return labels;
}

/**
 * Arama sonuçlarını başlıklarla puanlar.
 *
 * Sezon kuralı: sezon işaretli başlık yalnızca aynı sezonun kaydıyla eşleşir; sezonsuz başlık
 * 2. ve sonraki sezon kayıtlarıyla eşleşmez (1. sezon kaydında sezon işareti çoğu zaman yoktur).
 */
export function matchAnilibriaCandidates(titles: string[], releases: RawRelease[]): AnilibriaCandidate[] {
  const queries = titles
    .map((title) => ({ title: title.trim(), season: seasonOf(title) }))
    .filter((item) => item.title !== "");
  const scored = new Map<number, AnilibriaCandidate>();

  for (const release of releases) {
    if (typeof release.id !== "number" || !Number.isInteger(release.id)) continue;
    if (release.is_blocked_by_geo === true || release.is_blocked_by_copyrights === true) continue;
    const labels = anilibriaLabels(release);
    if (labels.length === 0) continue;

    let best = 0;
    for (const query of queries) {
      for (const label of labels) {
        const candidateSeason = seasonOf(label);
        if (query.season !== null) {
          if (candidateSeason !== query.season) continue;
        } else if (candidateSeason !== null && candidateSeason > 1) {
          continue;
        }
        const score = titleScore(query.title, label);
        if (score > best) best = score;
      }
    }
    if (best < MIN_SCORE) continue;

    const previous = scored.get(release.id);
    if (!previous || previous.score < best) {
      scored.set(release.id, { id: release.id, title: labels[0] ?? String(release.id), score: best });
    }
  }

  return [...scored.values()].sort((left, right) => right.score - left.score).slice(0, MAX_CANDIDATES);
}

/** Bölümün en yüksek çözünürlüklü HLS adresi (1080 → 720 → 480). */
export function pickHlsUrl(episode: RawEpisode): { url: string; quality: string } | null {
  const choices: [unknown, string][] = [
    [episode.hls_1080, "1080p"],
    [episode.hls_720, "720p"],
    [episode.hls_480, "480p"],
  ];
  for (const [value, quality] of choices) {
    if (typeof value === "string" && value.startsWith("https://")) return { url: value, quality };
  }
  return null;
}

const releaseCache = new Map<number, { at: number; episodes: RawEpisode[] }>();

async function fetchEpisodes(releaseId: number): Promise<RawEpisode[] | null> {
  const cached = releaseCache.get(releaseId);
  if (cached && Date.now() - cached.at < RELEASE_TTL_MS) return cached.episodes;

  const payload = (await getJson(`/api/v1/anime/releases/${releaseId}`)) as { episodes?: unknown } | null;
  if (!Array.isArray(payload?.episodes)) return null;
  const episodes = payload.episodes as RawEpisode[];

  releaseCache.set(releaseId, { at: Date.now(), episodes });
  if (releaseCache.size > RELEASE_CACHE_LIMIT) {
    const oldest = releaseCache.keys().next().value;
    if (oldest !== undefined) releaseCache.delete(oldest);
  }
  return episodes;
}

/** Liste gerçekten HLS oynatma listesi dönüyor mu? Ölü kaynak oynatıcıya gitmez. */
async function isPlaylistAlive(url: string): Promise<boolean> {
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "*/*" },
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    void response?.body?.cancel().catch(() => undefined);
    return false;
  }
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  const text = await response.text().catch(() => "");
  if (!text.trimStart().startsWith("#EXTM3U")) return false;
  return type.includes("mpegurl") || type.startsWith("text/") || type.includes("octet-stream");
}

/** Bir bölümün Anilibria kaynağını çözer; kaynak yoksa `null`. */
export async function resolveAnilibriaEpisode(input: {
  titles: string[];
  episode: number;
}): Promise<AnilibriaEpisode | null> {
  if (!anilibriaEnabled()) return null;
  if (input.titles.length === 0 || input.episode <= 0) return null;

  const queries = [...new Set(searchQueries(input.titles).slice(0, MAX_QUERIES).map((item) => item.query))];
  if (queries.length === 0) return null;

  const lists = await Promise.all(
    queries.map((query) => getJson(`/api/v1/app/search/releases?query=${encodeURIComponent(query)}`)),
  );
  const releases = lists.flatMap((list) => (Array.isArray(list) ? (list as RawRelease[]) : []));
  const candidates = matchAnilibriaCandidates(input.titles, releases);
  if (candidates.length === 0) return null;

  for (const candidate of candidates) {
    const episodes = await fetchEpisodes(candidate.id);
    if (!episodes) continue;
    const match = episodes.find((item) => Number(item.ordinal) === input.episode);
    if (!match) continue;
    const hls = pickHlsUrl(match);
    if (!hls) continue;
    if (!(await isPlaylistAlive(hls.url))) continue;

    return {
      provider: ANILIBRIA_PROVIDER,
      title: candidate.title,
      score: candidate.score,
      ttlMs: ANILIBRIA_TTL_MS,
      sources: [
        {
          url: hls.url,
          type: "hls",
          server: "anilibria",
          quality: hls.quality,
          referer: null,
          foreign: true,
        },
      ],
    };
  }

  return null;
}
