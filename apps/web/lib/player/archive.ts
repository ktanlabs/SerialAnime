import "server-only";

/**
 * TürkAnime arşivi (github.com/Berke-aras/turkanime-arsiv) istemcisi.
 *
 * Arşiv iki dosya ailesinden oluşur:
 *   kaynak/data.js      → [[slug, başlık, bölüm sayısı, link sayısı], ...] (6100+ anime)
 *   kaynak/b/<slug>.js  → o animenin bölümleri ve bölüm başına izleme linkleri
 *
 * Linkler üçüncü taraf sayfalarıdır (Sibnet, Uqload, GDrive, VK...); doğrudan video dosyası değildir.
 * Bu yüzden burada yalnızca "hangi bölümün hangi linkleri var" sorusu cevaplanır, oynatılabilir
 * adrese çevirme işi `extract.ts` içindedir.
 *
 * Veri statik dosyalar hâlinde olduğu için veritabanı gerekmez; süreç içi önbellek yeterli.
 */

const BASE = (
  process.env.ARCHIVE_BASE_URL?.trim() || "https://raw.githubusercontent.com/Berke-aras/turkanime-arsiv/main"
).replace(/\/+$/, "");

const FETCH_TIMEOUT_MS = 12_000;
const INDEX_TTL_MS = 6 * 60 * 60_000;
const ANIME_TTL_MS = 6 * 60 * 60_000;
const CACHE_LIMIT = 200;
const MATCH_THRESHOLD = 0.45;
const MAX_TITLES = 4;

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface ArchiveLink {
  /** Kaynak sağlayıcı adı: SIBNET, UQLOAD, GDRIVE... */
  player: string;
  fansub: string | null;
  url: string;
}

export interface ArchiveEpisode {
  slug: string;
  title: string;
  /** Arşivdeki bölüm numarası. */
  number: number;
  links: ArchiveLink[];
}

export interface ResolveInput {
  /** Animeden gelen başlıklar (yerel, İngilizce, romaji). */
  titles: string[];
  episode: number;
}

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
    for (const [staleKey, entry] of cache) if (entry.expiresAt < now) cache.delete(staleKey);
    if (cache.size >= CACHE_LIMIT) cache.clear();
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, value });
}

async function getText(path: string): Promise<string | null> {
  try {
    const response = await fetch(`${BASE}${path}`, {
      headers: { "user-agent": USER_AGENT, accept: "text/plain,*/*" },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

export function normalizeTitle(value: string): string {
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

interface IndexEntry {
  slug: string;
  title: string;
}

async function loadIndex(): Promise<IndexEntry[]> {
  const cached = readCache<IndexEntry[]>("index");
  if (cached) return cached;

  const raw = await getText("/kaynak/data.js");
  if (!raw) return [];

  const start = raw.indexOf("[[");
  const end = raw.lastIndexOf("]]");
  if (start < 0 || end <= start) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 2));
  } catch {
    return [];
  }

  const entries: IndexEntry[] = [];
  if (Array.isArray(parsed)) {
    for (const row of parsed) {
      if (!Array.isArray(row)) continue;
      const slug = row[0];
      const title = row[1];
      if (typeof slug === "string" && typeof title === "string") entries.push({ slug, title });
    }
  }

  if (entries.length > 0) writeCache("index", entries, INDEX_TTL_MS);
  return entries;
}

async function loadEpisodeList(slug: string): Promise<ArchiveEpisode[]> {
  const key = `anime:${slug}`;
  const cached = readCache<ArchiveEpisode[]>(key);
  if (cached) return cached;

  const raw = await getText(`/kaynak/b/${encodeURIComponent(slug)}.js`);
  if (!raw) return [];

  const start = raw.indexOf("=[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end <= start) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start + 1, end + 1));
  } catch {
    return [];
  }

  const episodes: ArchiveEpisode[] = [];
  if (Array.isArray(parsed)) {
    for (const row of parsed) {
      if (typeof row !== "object" || row === null) continue;
      const record = row as Record<string, unknown>;
      const number = typeof record.no === "number" ? record.no : null;
      const title = typeof record.ad === "string" ? record.ad : null;
      if (number === null || title === null) continue;

      const links: ArchiveLink[] = [];
      if (Array.isArray(record.links)) {
        for (const item of record.links) {
          if (typeof item !== "object" || item === null) continue;
          const link = item as Record<string, unknown>;
          // 'url' dışındaki tipler (mask/yol) turkanime sunucusuna bağımlıydı ve site kapandı.
          if (link.tip !== "url") continue;
          const player = typeof link.player === "string" ? link.player : null;
          const url = typeof link.url === "string" ? link.url : null;
          if (!player || !url || !/^https?:\/\//i.test(url)) continue;
          links.push({ player, fansub: typeof link.fansub === "string" ? link.fansub : null, url });
        }
      }
      episodes.push({ slug, title, number, links });
    }
  }

  if (episodes.length > 0) writeCache(key, episodes, ANIME_TTL_MS);
  return episodes;
}

async function findSlug(titles: string[]): Promise<string | null> {
  const index = await loadIndex();
  if (index.length === 0) return null;

  // Her başlık için ayrı arama yapmak yerine tek geçişte en iyi eşleşme toplanır.
  const candidates = titles.slice(0, MAX_TITLES);
  let best: { slug: string; score: number } | null = null;
  for (const entry of index) {
    const score = candidates.reduce((max, candidate) => Math.max(max, titleScore(candidate, entry.title)), 0);
    if (score >= 1) return entry.slug;
    if (!best || score > best.score) best = { slug: entry.slug, score };
  }

  return best && best.score >= MATCH_THRESHOLD ? best.slug : null;
}

/**
 * Bölümü arşivde bulur: başlıktan anime, numaradan bölüm. Arşivde olmayan/başlığı eşleşmeyen
 * animeler için `null` döner (oynatıcı "kaynak yok" gösterir).
 */
export async function resolveEpisode(input: ResolveInput): Promise<ArchiveEpisode | null> {
  const titles = [...new Set(input.titles.map((title) => title.trim()).filter(Boolean))];
  if (titles.length === 0) return null;

  const slug = await findSlug(titles);
  if (!slug) return null;

  const episodes = await loadEpisodeList(slug);
  if (episodes.length === 0) return null;

  const exact = episodes.find((episode) => episode.number === input.episode);
  const fallback = episodes[input.episode - 1];
  const hit = exact ?? fallback;
  if (!hit || hit.links.length === 0) return null;

  return { ...hit, slug };
}
