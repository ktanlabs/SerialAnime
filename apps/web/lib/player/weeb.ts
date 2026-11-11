import "server-only";

/**
 * weeb-cli (https://github.com/ewgsta/weeb-cli) REST sunucusu istemcisi.
 *
 * Site hiçbir gömülü oynatıcı kullanmaz: bölüm akışı burada, sunucu tarafında çözülür.
 * weeb-cli bir Python aracı olduğu için Next süreci içinde çalıştırılmaz; ayrı bir süreçte
 * (`weeb-cli serve restful --port 8080`) durur ve `WEEB_API_URL` ile adresi verilir.
 *
 * Akış adresleri tarayıcıya doğrudan verilmez: kaynak sunucular Referer ister ve CORS'a izin
 * vermez. Yol şu şekildedir: buradan çıkan upstream adres → imzalı proxy (`/api/player/media`).
 */

const TIMEOUT_MS = 12_000;
const SEARCH_TTL_MS = 10 * 60_000;
const STREAM_TTL_MS = 3 * 60_000;
const CACHE_LIMIT = 500;
const MAX_PROVIDERS = 4;
const MAX_TITLES = 4;
const MATCH_THRESHOLD = 0.45;

/** Varsayılan sağlayıcı sırası: Türkçe kaynaklar önce. */
const DEFAULT_PROVIDERS = ["animecix", "weeb", "turkanime", "allanime"];

export interface UpstreamSource {
  /** Kaynak sunucudaki doğrudan akış adresi (m3u8 veya mp4). */
  upstream: string;
  /** Kaynak sunucunun beklediği Referer (proxy bu başlığı ekler). */
  referer: string | null;
  type: "hls" | "file";
  quality: string | null;
  server: string | null;
}

export interface UpstreamSubtitle {
  url: string;
  label: string;
  lang: string;
}

export interface ResolvedEpisode {
  provider: string;
  providerAnimeId: string;
  episodeId: string;
  sources: UpstreamSource[];
  subtitles: UpstreamSubtitle[];
}

export interface ResolveInput {
  /** Denenecek başlıklar (yerel, İngilizce, romaji...). */
  titles: string[];
  year: number | null;
  /** Bölüm numarası (1 tabanlı). */
  episode: number;
}

/** `WEEB_API_URL` tanımlı değilse oynatıcı "yapılandırılmadı" durumunda kalır. */
export function weebBaseUrl(): string | null {
  const raw = process.env.WEEB_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

export function weebProviders(): string[] {
  const raw = process.env.WEEB_PROVIDERS?.trim();
  const list = (raw ? raw.split(",") : DEFAULT_PROVIDERS)
    .map((provider) => provider.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(list)].slice(0, MAX_PROVIDERS);
}

/* -------------------------------------------------------------------------- */
/* Önbellek — arama/bölüm listesi 10 dk, akış adresleri 3 dk (imzalı, kısa ömürlü). */
/* -------------------------------------------------------------------------- */

const cache = new Map<string, { expiresAt: number; value: unknown }>();

function readCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeCache(key: string, value: unknown, ttlMs: number) {
  if (cache.size >= CACHE_LIMIT) {
    const now = Date.now();
    for (const [key2, entry] of cache) if (entry.expiresAt < now) cache.delete(key2);
    if (cache.size >= CACHE_LIMIT) cache.clear();
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, value });
}

/* -------------------------------------------------------------------------- */
/* JSON yardımcıları — weeb-cli cevapları çalışma anında doğrulanır. */
/* -------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Köprü public bir adreste duruyorsa (`WEEB_API_TOKEN`) her isteğe ortak sır başlığı eklenir;
 * weeb-cli sunucusunda kimlik doğrulama yok, sırrı ters vekil doğrular (bkz. docs/player.md).
 */
function weebHeaders(): Record<string, string> {
  const token = process.env.WEEB_API_TOKEN?.trim();
  return token ? { accept: "application/json", "x-player-token": token } : { accept: "application/json" };
}

async function getJson(base: string, path: string): Promise<unknown> {
  try {
    const response = await fetch(`${base}${path}`, {
      headers: weebHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Sağlayıcı çağrıları */
/* -------------------------------------------------------------------------- */

interface SearchHit {
  id: string;
  title: string;
  year: number | null;
}

interface EpisodeHit {
  id: string;
  number: number | null;
}

interface StreamHit {
  url: string;
  referer: string | null;
  quality: string | null;
  server: string | null;
}

function normalizeTitle(value: string): string {
  return value
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 1 = tam eşleşme, 0.8 = biri diğerinin başı, 0.55'e kadar = kelime örtüşmesi. */
function titleScore(query: string, candidate: string): number {
  const left = normalizeTitle(query);
  const right = normalizeTitle(candidate);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (right.startsWith(left) || left.startsWith(right)) return 0.8;
  const leftTokens = new Set(left.split(" "));
  const rightTokens = right.split(" ");
  const hits = rightTokens.filter((token) => leftTokens.has(token)).length;
  if (hits === 0) return 0;
  return 0.55 * (hits / Math.max(leftTokens.size, rightTokens.length));
}

async function search(base: string, provider: string, query: string): Promise<SearchHit[]> {
  const key = `search:${provider}:${query}`;
  const cached = readCache<SearchHit[]>(key);
  if (cached) return cached;

  const json = asRecord(await getJson(base, `/api/search?provider=${encodeURIComponent(provider)}&q=${encodeURIComponent(query)}`));
  const hits: SearchHit[] = [];
  for (const item of asArray(json?.results)) {
    const record = asRecord(item);
    const id = record ? asString(record.id) : null;
    const title = record ? asString(record.title) : null;
    if (!id || !title) continue;
    hits.push({ id, title, year: record ? asNumber(record.year) : null });
  }
  if (hits.length > 0) writeCache(key, hits, SEARCH_TTL_MS);
  return hits;
}

async function listEpisodes(base: string, provider: string, providerAnimeId: string): Promise<EpisodeHit[]> {
  const key = `episodes:${provider}:${providerAnimeId}`;
  const cached = readCache<EpisodeHit[]>(key);
  if (cached) return cached;

  const json = asRecord(
    await getJson(base, `/api/anime/${encodeURIComponent(providerAnimeId)}/episodes?provider=${encodeURIComponent(provider)}`),
  );
  const episodes: EpisodeHit[] = [];
  for (const item of asArray(json?.episodes)) {
    const record = asRecord(item);
    const id = record ? asString(record.id) : null;
    if (!id) continue;
    episodes.push({ id, number: record ? asNumber(record.number) : null });
  }
  if (episodes.length > 0) writeCache(key, episodes, SEARCH_TTL_MS);
  return episodes;
}

function pickEpisode(episodes: EpisodeHit[], target: number): EpisodeHit | null {
  const exact = episodes.find((episode) => episode.number === target);
  if (exact) return exact;
  const numbered = episodes
    .filter((episode) => episode.number !== null)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  return numbered[target - 1] ?? null;
}

async function listStreams(
  base: string,
  provider: string,
  providerAnimeId: string,
  episodeId: string,
): Promise<StreamHit[]> {
  const key = `streams:${provider}:${providerAnimeId}:${episodeId}`;
  const cached = readCache<StreamHit[]>(key);
  if (cached) return cached;

  const json = asRecord(
    await getJson(
      base,
      `/api/anime/${encodeURIComponent(providerAnimeId)}/episodes/${encodeURIComponent(episodeId)}/streams?provider=${encodeURIComponent(provider)}&sort=desc`,
    ),
  );

  const streams: StreamHit[] = [];
  for (const item of asArray(json?.streams)) {
    const record = asRecord(item);
    const url = record ? asString(record.url) : null;
    if (!url || !/^https?:\/\//i.test(url)) continue;

    const headers = record ? asRecord(record.headers) : null;
    let referer: string | null = null;
    if (headers) {
      for (const [name, value] of Object.entries(headers)) {
        if (name.toLowerCase() === "referer" && typeof value === "string") referer = value;
      }
    }

    streams.push({
      url,
      referer,
      quality: record ? asString(record.quality) : null,
      server: record ? asString(record.server) : null,
    });
  }

  if (streams.length > 0) writeCache(key, streams, STREAM_TTL_MS);
  return streams;
}

function qualityRank(quality: string | null): number {
  if (!quality) return 0;
  if (/4k|2160/i.test(quality)) return 2160;
  const match = quality.match(/(\d{3,4})/);
  return match ? Number(match[1]) : 0;
}

function streamType(url: string): "hls" | "file" {
  return /\.m3u8(\?|#|$)/i.test(url) ? "hls" : "file";
}

function normalizeSubtitles(value: unknown): UpstreamSubtitle[] {
  const subtitles: UpstreamSubtitle[] = [];
  for (const item of asArray(value)) {
    const record = asRecord(item);
    const url = record ? asString(record.url) : null;
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const lang = (record ? (asString(record.lang) ?? asString(record.language) ?? asString(record.srclang)) : null) ?? "und";
    const label = (record ? (asString(record.label) ?? asString(record.name)) : null) ?? lang.toUpperCase();
    subtitles.push({ url, lang: lang.slice(0, 8), label });
  }
  return subtitles.slice(0, 12);
}

async function resolveWithProvider(base: string, provider: string, input: ResolveInput): Promise<ResolvedEpisode | null> {
  const titles = input.titles.slice(0, MAX_TITLES);

  // 1) Başlıktan sağlayıcı kimliği: ilk iyi eşleşmede dur.
  let best: { hit: SearchHit; score: number } | null = null;
  for (const title of titles) {
    for (const hit of await search(base, provider, title)) {
      const score = titles.reduce((max, candidate) => Math.max(max, titleScore(candidate, hit.title)), 0);
      const withYear = input.year && hit.year && Math.abs(input.year - hit.year) <= 1 ? score + 0.1 : score;
      if (!best || withYear > best.score) best = { hit, score: withYear };
    }
    if (best && best.score >= 0.8) break;
  }
  if (!best || best.score < MATCH_THRESHOLD) return null;

  // 2) Bölüm: önce numara, yoksa sıra.
  const episodes = await listEpisodes(base, provider, best.hit.id);
  const episode = pickEpisode(episodes, input.episode);
  if (!episode) return null;

  // 3) Akışlar: kaliteye göre yüksekten alta.
  const streams = await listStreams(base, provider, best.hit.id, episode.id);
  if (streams.length === 0) return null;

  const json = asRecord(
    await getJson(
      base,
      `/api/anime/${encodeURIComponent(best.hit.id)}/episodes/${encodeURIComponent(episode.id)}/streams?provider=${encodeURIComponent(provider)}&sort=desc`,
    ),
  );
  const subtitles = normalizeSubtitles(json?.subtitles);

  const sources = [...streams]
    .sort((a, b) => qualityRank(b.quality) - qualityRank(a.quality))
    .slice(0, 6)
    .map<UpstreamSource>((stream) => ({
      upstream: stream.url,
      referer: stream.referer,
      type: streamType(stream.url),
      quality: stream.quality,
      server: stream.server,
    }));

  return { provider, providerAnimeId: best.hit.id, episodeId: episode.id, sources, subtitles };
}

/**
 * Bölüm akışını sağlayıcı sırasıyla çözer: ilk kaynak bulunan sağlayıcı kazanır.
 * Hiçbiri bulunamazsa `null` (oynatıcı "kaynak yok" durumunu gösterir).
 */
export async function resolveEpisode(input: ResolveInput): Promise<ResolvedEpisode | null> {
  const base = weebBaseUrl();
  const titles = [...new Set(input.titles.map((title) => title.trim()).filter(Boolean))].slice(0, MAX_TITLES);
  if (!base || titles.length === 0) return null;

  const key = `resolve:${input.year ?? "-"}:${titles.join("|")}:${input.episode}`;
  const cached = readCache<ResolvedEpisode>(key);
  if (cached) return cached;

  for (const provider of weebProviders()) {
    const resolved = await resolveWithProvider(base, provider, { ...input, titles }).catch(() => null);
    if (resolved) {
      writeCache(key, resolved, STREAM_TTL_MS);
      return resolved;
    }
  }
  return null;
}
