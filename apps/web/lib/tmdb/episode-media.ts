import "server-only";

import { db, eq, schema, sql } from "@serialanime/db";
import { tmdbConfigured, tmdbGet, tmdbImage } from "@/lib/tmdb/client";

/**
 * Bölüm görselleri (TMDB).
 *
 * AniList bölüm başına görsel vermediği için bölüm kartları anime kapağını tekrar ediyordu.
 * Burada TMDB'deki dizinin bölümleri (still + Türkçe ad/özet) çekilir, `episode_media`
 * tablosuna yazılır ve bölüm numarasına göre döndürülür.
 *
 * Önemli davranışlar:
 *  - TMDB anahtarı yoksa ya da TMDB yanıt vermezse önbellekteki satırlar döner; hata yutulur.
 *  - Tazelik 14 gündür. Süresi dolmuş veri varsa yeni çekim denenir, başarısız olursa ESKİ veri kalır.
 *  - Bölüm eşleştirmesi sezonların yayın sırasına göre düzleştirilmesiyle yapılır (1. sezon 1–12,
 *    2. sezon 13–24 …). Anime filmleri/özel bölümleri (season 0) atlanır.
 */

const FRESH_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_SEASONS = 8;
const MAX_EPISODES = 400;

export interface EpisodeMediaEntry {
  stillUrl: string | null;
  title: string | null;
  overview: string | null;
}

export interface EpisodeMediaResult {
  entries: Record<number, EpisodeMediaEntry>;
  /** Görseli olan bölüm sayısı. */
  withStill: number;
  /** TMDB anahtarı yapılandırılmış mı? */
  configured: boolean;
  source: "cache" | "tmdb" | "none";
}

interface TmdbSearchResponse {
  results?: { id: number; name?: string; original_name?: string; first_air_date?: string; popularity?: number }[];
}

interface TmdbShowResponse {
  id?: number;
  name?: string;
  first_air_date?: string;
  seasons?: { season_number?: number; episode_count?: number; air_date?: string | null }[];
}

interface TmdbSeasonResponse {
  episodes?: {
    episode_number?: number;
    name?: string;
    overview?: string;
    still_path?: string | null;
    air_date?: string | null;
  }[];
}

interface AnimeRef {
  id: number;
  displayTitle: string;
  titleEnglish: string | null;
  titleRomaji: string | null;
  titleNative: string | null;
  seasonYear: number | null;
  episodes: number | null;
}

/** Karşılaştırma için sadeleştirme: küçük harf, noktalama yok, Türkçe harfler ASCII'ye iner. */
function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(season|part|cour|the|movie)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function similarity(a: string, b: string): number {
  const left = normalize(a);
  const right = normalize(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) {
    return 0.75 + Math.min(left.length, right.length) / Math.max(left.length, right.length) / 4;
  }
  // Kelime örtüşmesi: "jujutsu kaisen 2nd season" ↔ "jujutsu kaisen".
  const leftWords = new Set(left.split(" ").filter((word) => word.length > 2));
  const rightWords = new Set(right.split(" ").filter((word) => word.length > 2));
  if (leftWords.size === 0 || rightWords.size === 0) return 0;
  let shared = 0;
  for (const word of leftWords) if (rightWords.has(word)) shared += 1;
  return (shared / Math.max(leftWords.size, rightWords.size)) * 0.9;
}

function yearOf(date: string | undefined | null): number | null {
  if (!date) return null;
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) && year > 1900 ? year : null;
}

/** En iyi eşleşen TMDB dizisini bulur; birden fazla başlık denendiği için en yüksek skor kazanır. */
async function findShow(anime: AnimeRef): Promise<number | null> {
  const candidates = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative]
    .filter((title): title is string => typeof title === "string" && title.trim() !== "")
    .map((title) => title.trim());
  if (candidates.length === 0) return null;

  const results = await Promise.all(
    [...new Set(candidates)].slice(0, 3).map((query) =>
      tmdbGet<TmdbSearchResponse>("/search/tv", { query, include_adult: "false" }),
    ),
  );

  let best: { id: number; score: number } | null = null;
  for (const response of results) {
    for (const hit of response?.results ?? []) {
      if (!hit.name && !hit.original_name) continue;
      const nameScore = Math.max(
        ...candidates.map((title) => similarity(title, hit.name ?? hit.original_name ?? "")),
      );
      const hitYear = yearOf(hit.first_air_date);
      const yearPenalty =
        anime.seasonYear && hitYear ? Math.min(Math.abs(anime.seasonYear - hitYear) * 0.08, 0.32) : 0;
      const score = nameScore - yearPenalty + Math.min((hit.popularity ?? 0) / 5000, 0.05);
      if (nameScore >= 0.45 && (!best || score > best.score)) best = { id: hit.id, score };
    }
  }
  return best?.id ?? null;
}

async function fetchSeason(showId: number, seasonNumber: number): Promise<NonNullable<TmdbSeasonResponse["episodes"]>> {
  const season = await tmdbGet<TmdbSeasonResponse>(`/tv/${showId}/season/${seasonNumber}`);
  return season?.episodes ?? [];
}

/** TMDB'den bölümleri düzleştirilmiş sırayla çeker. */
async function fetchFromTmdb(anime: AnimeRef): Promise<{ tmdbId: number; rows: Omit<typeof schema.episodeMedia.$inferInsert, "animeId">[] } | null> {
  if (!tmdbConfigured()) return null;
  const showId = await findShow(anime);
  if (!showId) return null;

  const show = await tmdbGet<TmdbShowResponse>(`/tv/${showId}`);
  const seasons = (show?.seasons ?? [])
    .filter((season) => (season.season_number ?? 0) > 0 && (season.episode_count ?? 0) > 0)
    .sort((a, b) => (a.season_number ?? 0) - (b.season_number ?? 0))
    .slice(0, MAX_SEASONS);
  if (seasons.length === 0) return null;

  const seasonEpisodes = await Promise.all(
    seasons.map(async (season) => ({ season: season.season_number ?? 1, episodes: await fetchSeason(showId, season.season_number ?? 1) })),
  );

  const rows: Omit<typeof schema.episodeMedia.$inferInsert, "animeId">[] = [];
  let absolute = 0;
  for (const { season, episodes } of seasonEpisodes) {
    for (const episode of [...episodes].sort((a, b) => (a.episode_number ?? 0) - (b.episode_number ?? 0))) {
      absolute += 1;
      if (rows.length >= MAX_EPISODES) break;
      const title = episode.name?.trim();
      const overview = episode.overview?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
      rows.push({
        episode: absolute,
        stillUrl: tmdbImage(episode.still_path, "w300"),
        title: title && title !== "Episode " + absolute ? title : null,
        overview: overview || null,
        tmdbId: showId,
        seasonNumber: season,
        language: "tr-TR",
        fetchedAt: new Date(),
      });
    }
    if (rows.length >= MAX_EPISODES) break;
  }
  return { tmdbId: showId, rows };
}

function toResult(entries: Record<number, EpisodeMediaEntry>, source: EpisodeMediaResult["source"]): EpisodeMediaResult {
  return {
    entries,
    withStill: Object.values(entries).filter((entry) => entry.stillUrl !== null).length,
    configured: tmdbConfigured(),
    source,
  };
}

async function readCache(animeId: number) {
  const rows = await db
    .select()
    .from(schema.episodeMedia)
    .where(eq(schema.episodeMedia.animeId, animeId))
    .orderBy(schema.episodeMedia.episode)
    .catch(() => []);
  const entries: Record<number, EpisodeMediaEntry> = {};
  for (const row of rows) {
    entries[row.episode] = { stillUrl: row.stillUrl, title: row.title, overview: row.overview };
  }
  const freshest = rows.reduce((latest, row) => Math.max(latest, row.fetchedAt.getTime()), 0);
  return { rows, entries, fresh: rows.length > 0 && Date.now() - freshest < FRESH_MS };
}

/**
 * Detay sayfası için: önbellek taze ise doğrudan döner; değilse TMDB'yi dener ve
 * sonucu kalıcılaştırır. Hata hâlinde önbellek (varsa) döner.
 */
export async function getEpisodeMedia(anime: AnimeRef): Promise<EpisodeMediaResult> {
  const cached = await readCache(anime.id);
  if (cached.fresh || !tmdbConfigured()) return toResult(cached.entries, cached.rows.length > 0 ? "cache" : "none");

  const fetched = await fetchFromTmdb(anime);
  if (!fetched || fetched.rows.length === 0) {
    return toResult(cached.entries, cached.rows.length > 0 ? "cache" : "none");
  }

  await db
    .insert(schema.episodeMedia)
    .values(fetched.rows.map((row) => ({ ...row, animeId: anime.id })))
    .onConflictDoUpdate({
      target: [schema.episodeMedia.animeId, schema.episodeMedia.episode],
      set: {
        stillUrl: sql`excluded.still_url`,
        title: sql`excluded.title`,
        overview: sql`excluded.overview`,
        tmdbId: sql`excluded.tmdb_id`,
        seasonNumber: sql`excluded.season_number`,
        language: sql`excluded.language`,
        fetchedAt: sql`excluded.fetched_at`,
      },
    })
    .catch(() => undefined);

  const entries: Record<number, EpisodeMediaEntry> = {};
  for (const row of fetched.rows) {
    entries[row.episode] = { stillUrl: row.stillUrl ?? null, title: row.title ?? null, overview: row.overview ?? null };
  }
  return toResult(entries, "tmdb");
}

/**
 * Sayfa açılışını bekletmemek için: TMDB çekimini kısa bir süreyle sınırlar, gecikirse
 * önbellekteki veriyle devam eder. Çekim arka planda tamamlanmaya devam eder.
 */
export async function getEpisodeMediaQuick(anime: AnimeRef, timeoutMs = 2_500): Promise<EpisodeMediaResult> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  const result = await Promise.race([getEpisodeMedia(anime).catch(() => null), timeout]);
  if (result) return result;
  const cached = await readCache(anime.id);
  return toResult(cached.entries, cached.rows.length > 0 ? "cache" : "none");
}

/** Yönetici düğmesi: seçili anime için kapakları hemen çeker ve satır sayısını döndürür. */
export async function refreshEpisodeMediaForAnime(animeId: number): Promise<{ configured: boolean; withStill: number; total: number }> {
  const [row] = await db
    .select({
      id: schema.anime.id,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
      seasonYear: schema.anime.seasonYear,
      episodes: schema.anime.episodes,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1);
  if (!row) return { configured: tmdbConfigured(), withStill: 0, total: 0 };

  // Zorunlu tazeleme: taze olsa bile yeniden çekilir (yönetici düğmeye bastı).
  const fetched = await fetchFromTmdb(row);
  if (fetched && fetched.rows.length > 0) {
    await db
      .insert(schema.episodeMedia)
      .values(fetched.rows.map((item) => ({ ...item, animeId })))
      .onConflictDoUpdate({
        target: [schema.episodeMedia.animeId, schema.episodeMedia.episode],
        set: {
          stillUrl: sql`excluded.still_url`,
          title: sql`excluded.title`,
          overview: sql`excluded.overview`,
          tmdbId: sql`excluded.tmdb_id`,
          seasonNumber: sql`excluded.season_number`,
          language: sql`excluded.language`,
          fetchedAt: sql`excluded.fetched_at`,
        },
      })
      .catch(() => undefined);
  }
  const cached = await readCache(animeId);
  return { configured: tmdbConfigured(), withStill: Object.values(cached.entries).filter((entry) => entry.stillUrl).length, total: cached.rows.length };
}
