import "server-only";

import type { PlayerCachedSource } from "@serialanime/db";

/**
 * L1 kaynak katmanı: hızlı JSON API.
 *
 * Sağlayıcı sitelerini kazımak yerine tek bir JSON API kullanır. İki istek yeter:
 *
 *   GET /search?q=<başlık>      -> aday animeler (slug)
 *   GET /animes/<slug>          -> künye + TÜM bölümler + her bölümün oynatma adresleri
 *
 * Dönen `watch` adresi doğrudan oynatılabilir MP4'tür (Range destekli, CORS açık) ve **imzası
 * yoktur**: adres, içerik kimliği silinmedikçe çalışır. Bu yüzden bir kez alınan adres uzun süre
 * saklanabilir; oynatma sırasında ne API'ye ne GitHub Actions'a gidilir.
 */

/** Ayarlanabilir taban adres; varsayılan halka açık API. */
const DEFAULT_BASE_URL = "https://anime-api.ewgsta.workers.dev";

/** Önbellek satırında bu sağlayıcı adı görünür. */
export const FAST_PROVIDER = "ewgsta";

/**
 * L1 adreslerinin ömrü. Adresler imzalı değil, içerik kimliğine bağlı: kendiliğinden ölmez. Yine de
 * bir sınır konur ki silinen dosyalar sonsuza kadar servis edilmesin.
 */
export const FAST_LINK_TTL_MS = 90 * 24 * 60 * 60_000;

/** Başlık eşleşmesinde kabul edilen en düşük puan (resolve.py ile aynı). */
const MIN_SCORE = 0.45;
/**
 * En fazla bu kadar arama sorgusu denenir.
 *
 * API'nin araması birebir metin aramasıdır: `Frieren: Beyond Journey’s End` (kıvrık kesme)
 * boş liste döner, `Frieren` ise seriyi bulur. Bu yüzden her başlık için kısa biçimler de
 * denenir; yoksa kaynak varken "bulunamadı" deniyordu.
 */
const MAX_QUERIES = 6;
/** Ağ zaman aşımı: kullanıcı bu katmanda beklemesin. */
const TIMEOUT_MS = 6_000;
/**
 * API, tarayıcı olmayan User-Agent'ı Cloudflare bot kontrolünde 403 ile reddediyor.
 */
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface FastCandidate {
  slug: string;
  title: string;
  score: number;
}

export interface FastEpisode {
  provider: string;
  /** Sağlayıcıdaki anime adı (eşleşme kaydı için). */
  title: string;
  /** Eşleşme puanı (0-1). */
  score: number;
  sources: PlayerCachedSource[];
}

/** Katman açık mı. `PLAYER_FAST_API=0` ile kapatılır. */
export function fastSourceEnabled(): boolean {
  const flag = process.env.PLAYER_FAST_API?.trim().toLowerCase();
  return flag !== "0" && flag !== "off" && flag !== "false";
}

function baseUrl(): string {
  const configured = process.env.PLAYER_FAST_API_URL?.trim();
  return (configured && configured.startsWith("https://") ? configured : DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/**
 * Sezon işareti: API'de sezonlar ayrı kayıt (`Dandadan 3rd Season`).
 *
 * Kısa sorgu başka sezonun kaydını bulabildiği için, sezon işaretli başlıklarda yalnızca aynı
 * sezon numarasını taşıyan aday kabul edilir; yanlış sezonun bölümü gösterilmez.
 */
const SEASON_PATTERN = /(\d+)\s*(?:st|nd|rd|th)\s*season|season\s*(\d+)|(\d+)\.\s*sezon/i;

/** Başlıktaki sezon numarası; yoksa `null`. */
export function seasonOf(title: string): number | null {
  const match = title.match(SEASON_PATTERN);
  if (!match) return null;
  const raw = match[1] ?? match[2] ?? match[3];
  return raw ? Number(raw) : null;
}

/** Türkçe karakterleri de sadeleştirip karşılaştırılabilir hâle getirir. */
export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Sezon işaretini tek biçime getirir: `Dandadan 3rd Season` ve `Dandadan 3. Sezon` →
 * `dandadan s3`.\n *
 * Aksi hâlde aynı sezon iki sitede farklı yazıldığı için puan eşiğin altında kalıyordu.
 */
export function canonicalTitle(value: string): string {
  const season = seasonOf(value);
  const base = normalizeTitle(value.replace(SEASON_PATTERN, " "));
  return season === null ? base : `${base} s${season}`;
}

/**
 * Başlık benzerliği (0-1). Eşit ad 1.0; biri diğerinin başlangıcıysa 0.8; ortak sözcük oranı 0.55.
 * `resolve.py` içindeki puanla aynı davranır ki iki katman aynı başlığı seçsin.
 */
export function titleScore(query: string, candidate: string): number {
  const left = canonicalTitle(query);
  const right = canonicalTitle(candidate);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (right.startsWith(left) || left.startsWith(right)) return 0.8;
  const leftTokens = new Set(left.split(" "));
  const rightTokens = right.split(" ");
  const hits = rightTokens.filter((token) => leftTokens.has(token)).length;
  if (hits === 0) return 0;
  return 0.55 * (hits / Math.max(leftTokens.size, rightTokens.length));
}

/**
 * Adaylardan en iyi eşleşmeyi seçer.
 *
 * Aynı slug birden çok başlıkla eşleşebilir: en yüksek puan tutulur. Eşik altındaki adaylar
 * elenir — eksik kaynak, yanlış anime göstermekten iyidir.
 */
export function pickBestCandidate(titles: string[], candidates: FastCandidate[]): FastCandidate | null {
  let best: FastCandidate | null = null;
  for (const candidate of candidates) {
    for (const title of titles) {
      const score = titleScore(title, candidate.title);
      if (score < MIN_SCORE) continue;
      if (!best || score > best.score) best = { ...candidate, score };
    }
  }
  return best;
}

/**
 * `watch_url` içindeki base64 jetonu çözer ve oynatılabilir adresi döndürür.
 *
 * Adres API'nin kendi alan adında olmalı ve yalnızca `backblaze` kaynağı kullanılır: diğer
 * yansımalar 403 dönüyor, imzalı yollar ise saatler içinde ölüyor.
 */
export function decodeWatchUrl(watchUrl: string, base: string): PlayerCachedSource | null {
  let absolute: URL;
  try {
    absolute = new URL(watchUrl, `${base}/`);
  } catch {
    return null;
  }
  if (absolute.origin !== new URL(base).origin) return null;
  const marker = `${absolute.origin}/watch/`;
  if (!absolute.pathname.startsWith("/watch/")) return null;

  const token = absolute.pathname.slice("/watch/".length);
  let payload: { id?: unknown; src?: unknown };
  try {
    payload = JSON.parse(Buffer.from(token, "base64").toString("utf8")) as typeof payload;
  } catch {
    return null;
  }
  if (typeof payload.id !== "string" || payload.id.length < 8) return null;
  if (payload.src !== "backblaze") return null;

  return { url: `${marker}${token}`, type: "file", server: "weeb (CDN)", quality: null, referer: null };
}

/**
 * Adresin gerçekten oynatılabilir MP4 verip vermediğini sorar.
 *
 * `watch` adresi her zaman dosya döndürmüyor: bazı seriler (ör. One Piece) HLS listesi dönüyor ve
 * listedeki parçalar (`segment0.ts`) bizim istemcimizden açılamıyor. Böyle kaynaklar elenir;
 * oynatıcıya yalnızca `video/*` dönen adresler verilir.
 */
async function detectKind(url: string): Promise<"file" | "hls" | "blocked" | "unknown"> {
  const response = await fetch(url, {
    headers: { range: "bytes=0-0", "user-agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response) return "unknown";
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  void response.body?.cancel().catch(() => undefined);
  if (!response.ok) return "blocked";
  if (type.includes("mpegurl")) return "hls";
  if (type.startsWith("video/") || type.includes("octet-stream")) return "file";
  return "blocked";
}

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${baseUrl()}${path}`, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) return null;
  return response.json().catch(() => null);
}

interface SearchItem {
  name?: unknown;
  slug?: unknown;
}

interface EpisodeItem {
  episode_number?: unknown;
  sources?: unknown;
}

/**
 * Aranacak sorgular: tam başlık, iki nokta öncesi ve sezon işareti çıkarılmış hâli.
 *
 * `season` alanı doluysa sorgu bir sezona aittir; o sorgudan gelen adayın da aynı sezonu
 * taşıması gerekir.
 */
export function searchQueries(titles: string[]): { query: string; season: number | null }[] {
  const seen = new Set<string>();
  const queries: { query: string; season: number | null }[] = [];
  const push = (query: string, season: number | null) => {
    const key = normalizeTitle(query);
    if (!key || seen.has(key) || queries.length >= MAX_QUERIES) return;
    seen.add(key);
    queries.push({ query: query.trim(), season });
  };

  for (const title of titles) {
    push(title, null);
    const beforeColon = title.split(":")[0]?.trim() ?? "";
    if (beforeColon && beforeColon !== title.trim()) push(beforeColon, null);
    const season = seasonOf(title);
    if (season !== null) {
      const base = title
        .replace(SEASON_PATTERN, " ")
        .replace(/[:\-–—]+\s*$/, "")
        .replace(/\s+/g, " ")
        .trim();
      if (base) push(base, season);
    }
  }
  return queries;
}

/**
 * Katalog: API'nin tüm başlıkları (`/animes`).
 *
 * Arama birebir metin araması olduğu için "Howl‘s Moving Castle" gibi farklı kesme işareti
 * taşıyan başlıklar aranamıyor. Katalog bir kez çekilip örnekte tutulur ve başlıklar yerel
 * olarak puanlanır; böylece kaynak varken "bulunamadı" denmez.
 */
const CATALOG_TTL_MS = 6 * 60 * 60_000;
const CATALOG_PAGE_LIMIT = 500;
const CATALOG_MAX_PAGES = 4;
let catalogCache: { at: number; items: { slug: string; title: string }[] } | null = null;

async function loadCatalog(): Promise<{ slug: string; title: string }[]> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.items;
  const items: { slug: string; title: string }[] = [];
  for (let page = 1; page <= CATALOG_MAX_PAGES; page += 1) {
    const payload = (await getJson(`/animes?page=${page}&limit=${CATALOG_PAGE_LIMIT}`)) as
      | { data?: SearchItem[] }
      | null;
    const batch = Array.isArray(payload?.data) ? payload.data : [];
    for (const item of batch) {
      if (typeof item.slug !== "string" || item.slug === "") continue;
      items.push({ slug: item.slug, title: typeof item.name === "string" ? item.name : item.slug });
    }
    if (batch.length < CATALOG_PAGE_LIMIT) break;
  }
  if (items.length > 0) catalogCache = { at: Date.now(), items };
  return items;
}

/** Katalogdaki adları başlıklarla puanlar; sezon işareti uyuşmayanları eler. */
export function matchCatalog(titles: string[], catalog: { slug: string; title: string }[]): FastCandidate[] {
  const wanted = titles.map((title) => ({ title, season: seasonOf(title) }));
  const scored: FastCandidate[] = [];
  for (const item of catalog) {
    let best = 0;
    for (const query of wanted) {
      const score = titleScore(query.title, item.title);
      if (score < MIN_SCORE) continue;
      // Sezon işaretli başlıkta farklı sezonun kaydı gösterilmez.
      if (query.season !== null && seasonOf(item.title) !== query.season) continue;
      if (score > best) best = score;
    }
    if (best > 0) scored.push({ slug: item.slug, title: item.title, score: best });
  }
  return scored.sort((left, right) => right.score - left.score).slice(0, 5);
}

/** Sorguları paralel çalıştırır; aday listesi döner. */
export async function searchCandidates(titles: string[]): Promise<FastCandidate[]> {
  const found = new Map<string, FastCandidate>();
  const queries = searchQueries(titles);
  const responses = await Promise.all(
    queries.map(async (item) => ({
      season: item.season,
      payload: (await getJson(`/search?q=${encodeURIComponent(item.query)}`)) as { data?: SearchItem[] } | null,
    })),
  );

  for (const { season, payload } of responses) {
    if (!payload || !Array.isArray(payload.data)) continue;
    for (const item of payload.data) {
      if (typeof item.slug !== "string" || item.slug === "") continue;
      const name = typeof item.name === "string" ? item.name : item.slug;
      // Sezon işaretli sorgu yalnızca aynı sezonun kaydını kabul eder.
      if (season !== null && seasonOf(name) !== season) continue;
      if (!found.has(item.slug)) found.set(item.slug, { slug: item.slug, title: name, score: 0 });
    }
  }
  if (found.size === 0) {
    const catalog = await loadCatalog().catch(() => []);
    return matchCatalog(titles, catalog);
  }
  return [...found.values()];
}

/**
 * Bir bölümün oynatılabilir adreslerini döndürür.
 *
 * Tek `animes/<slug>` çağrısı bütün bölümleri taşıdığı için sezonun tamamı ~0,5 saniyede elde
 * edilir; bölüm başına ayrı istek yapılmaz.
 */
export async function resolveFastEpisode(input: {
  titles: string[];
  episode: number;
}): Promise<FastEpisode | null> {
  if (!fastSourceEnabled()) return null;
  const best = pickBestCandidate(input.titles, await searchCandidates(input.titles));
  if (!best) return null;

  const payload = (await getJson(`/animes/${encodeURIComponent(best.slug)}`)) as
    | { data?: { episodes?: EpisodeItem[] } }
    | null;
  const episodes = payload?.data?.episodes;
  if (!Array.isArray(episodes)) return null;

  const match = episodes.find((item) => Number(item.episode_number) === input.episode);
  if (!match || !Array.isArray(match.sources)) return null;

  const decoded: PlayerCachedSource[] = [];
  for (const raw of match.sources as { watch_url?: unknown }[]) {
    if (typeof raw?.watch_url !== "string") continue;
    const source = decodeWatchUrl(raw.watch_url, baseUrl());
    if (source && !decoded.some((item) => item.url === source.url)) decoded.push(source);
  }

  // Oynatılabilirliği doğrula: HLS listesi dönen adresler bizim oynatıcıda açılmıyor.
  const kinds = await Promise.all(decoded.map((source) => detectKind(source.url)));
  const valid = decoded.filter((_source, index) => kinds[index] !== "hls" && kinds[index] !== "blocked");
  if (valid.length === 0) return null;

  return { provider: FAST_PROVIDER, title: best.title, score: best.score, sources: valid };
}
