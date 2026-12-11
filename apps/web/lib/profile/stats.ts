import "server-only";

import { and, db, eq, schema, sql } from "@serialanime/db";
import { averageStars, contentFilterFor, type ContentViewer } from "@serialanime/shared";

/**
 * Profil istatistik kartı. Tüm sayılar gerçek veriden gelir: izleme ilerlemesi
 * (`watch_progress`) ve kütüphane girdileri (`library_entries`). Hiçbiri tahmin değildir;
 * yeni kullanıcıda sıfır döner ve arayüz bunu açıkça söyler.
 */
export interface WatchStats {
  /** Tamamlanmış bölüm sayısı. */
  episodesWatched: number;
  /** İzlenen toplam süre (saat, bir ondalık). */
  hoursWatched: number;
  /** İzlemeye başlanan farklı anime sayısı. */
  animeStarted: number;
  /** Kütüphanede "tamamlandı" işaretli anime sayısı. */
  completedAnime: number;
  ratedCount: number;
  /** Yıldız ortalaması (0-5). Puan yoksa null. */
  averageRating: number | null;
  likedCount: number;
  /** En çok tamamlanan bölüm izlenen tür. */
  topGenre: string | null;
}

export const EMPTY_WATCH_STATS: WatchStats = {
  episodesWatched: 0,
  hoursWatched: 0,
  animeStarted: 0,
  completedAnime: 0,
  ratedCount: 0,
  averageRating: null,
  likedCount: 0,
  topGenre: null,
};

/** İzleyicinin içerik filtresi burada da uygulanır: istatistik, 18+ içeriği sızdırmanın yolu olamaz. */
export async function getWatchStats(
  userId: string,
  viewer: ContentViewer | null,
): Promise<WatchStats> {
  const filter = contentFilterFor(viewer);
  const animeConditions = [eq(schema.libraryEntry.userId, userId)];
  if (!filter.includeAdult) animeConditions.push(eq(schema.anime.isAdult, false));

  const progressConditions = [eq(schema.watchProgress.userId, userId)];
  if (!filter.includeAdult) progressConditions.push(eq(schema.anime.isAdult, false));

  const [progressRows, libraryRows, genreRows] = await Promise.all([
    db
      .select({
        episodesWatched: sql<number>`count(*) filter (where ${schema.watchProgress.completed})::int`,
        // Yarıda bırakılan bölümler izlenen süreye kaldığı yerden eklenir; bitmiş bölüm tam sayılır.
        secondsWatched: sql<number>`coalesce(sum(case when ${schema.watchProgress.completed} then ${schema.watchProgress.durationSec} else ${schema.watchProgress.positionSec} end), 0)::int`,
        animeStarted: sql<number>`count(distinct ${schema.watchProgress.animeId})::int`,
      })
      .from(schema.watchProgress)
      .innerJoin(schema.anime, eq(schema.watchProgress.animeId, schema.anime.id))
      .where(and(...progressConditions)),
    db
      .select({
        completedAnime: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'completed')::int`,
        ratedCount: sql<number>`count(${schema.libraryEntry.ratingHalfSteps})::int`,
        ratingSum: sql<number>`coalesce(sum(${schema.libraryEntry.ratingHalfSteps}), 0)::int`,
        likedCount: sql<number>`count(*) filter (where ${schema.libraryEntry.liked})::int`,
      })
      .from(schema.libraryEntry)
      .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
      .where(and(...animeConditions)),
    // En çok izlenen tür: dizi sütunu satırlara açılır. Güvenli mod açıksa Ecchi atlanır, bu
    // yüzden ilk birkaç tür okunup seçim JavaScript'te yapılır.
    filter.excludeEcchi
      ? fetchGenreRows(userId, filter.includeAdult, 8)
      : fetchGenreRows(userId, filter.includeAdult, 1),
  ]);

  const progress = progressRows[0];
  const library = libraryRows[0];
  const ratedCount = library?.ratedCount ?? 0;
  const topGenre = genreRows.find(
    (row) => !(filter.excludeEcchi && row.genre === "Ecchi"),
  )?.genre ?? null;

  return {
    episodesWatched: progress?.episodesWatched ?? 0,
    hoursWatched: Math.round(((progress?.secondsWatched ?? 0) / 3600) * 10) / 10,
    animeStarted: progress?.animeStarted ?? 0,
    completedAnime: library?.completedAnime ?? 0,
    ratedCount,
    averageRating: averageStars(library?.ratingSum ?? 0, ratedCount),
    likedCount: library?.likedCount ?? 0,
    topGenre,
  };
}

export interface GenreShare {
  genre: string;
  count: number;
  /** Tamamlanan bölümlerin yüzdesi (0–100). */
  percent: number;
}

/**
 * En çok izlenen türler ve yüzdeleri. Yüzde, tamamlanan bölüm sayısına göredir;
 * aynı bölüm birden çok türe yazılabildiği için toplam %100'ü aşabilir.
 */
export async function getGenreShares(
  userId: string,
  viewer: ContentViewer | null,
  limit = 5,
): Promise<GenreShare[]> {
  const filter = contentFilterFor(viewer);
  const result = await db.execute<{ genre: string; count: number; total: number }>(sql`
    select genre, count(*)::int as count, sum(count(*)) over ()::int as total
    from watch_progress wp
    join anime a on a.id = wp.anime_id
    cross join lateral unnest(a.genres) as genre
    where wp.user_id = ${userId}
      and wp.completed = true
      ${filter.includeAdult ? sql`` : sql`and a.is_adult = false`}
      ${filter.excludeEcchi ? sql`and genre <> 'Ecchi'` : sql``}
    group by genre
    order by count desc, genre asc
    limit ${limit}
  `);

  return result.rows.map((row) => {
    const count = Number(row.count);
    const total = Number(row.total) || 0;
    return {
      genre: row.genre,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });
}

async function fetchGenreRows(
  userId: string,
  includeAdult: boolean,
  limit: number,
): Promise<{ genre: string }[]> {
  const result = await db.execute<{ genre: string }>(sql`
    select genre
    from watch_progress wp
    join anime a on a.id = wp.anime_id
    cross join lateral unnest(a.genres) as genre
    where wp.user_id = ${userId}
      and wp.completed = true
      ${includeAdult ? sql`` : sql`and a.is_adult = false`}
    group by genre
    order by count(*) desc, genre asc
    limit ${limit}
  `);
  return result.rows;
}
