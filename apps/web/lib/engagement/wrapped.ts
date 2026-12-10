import "server-only";

import { and, db, eq, gte, inArray, lt, schema, sql } from "@serialanime/db";
import { longestConsecutiveRun, monthRangeFor, type MonthRange } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import type { WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

/** Sunucu tarafı takma ad — tek doğruluk kaynağı `lib/engagement/wrapped-shared.ts`'teki DTO'dur. */
export type WrappedSummary = WrappedSummaryDto;

const summaryCols = {
  periodKey: schema.wrappedSummary.periodKey,
  episodesWatched: schema.wrappedSummary.episodesWatched,
  hoursWatched: schema.wrappedSummary.hoursWatched,
  topGenre: schema.wrappedSummary.topGenre,
  topAnimeIds: schema.wrappedSummary.topAnimeIds,
  mostActiveWeekday: schema.wrappedSummary.mostActiveWeekday,
  streakDays: schema.wrappedSummary.streakDays,
  xpEarned: schema.wrappedSummary.xpEarned,
  computedAt: schema.wrappedSummary.computedAt,
};

async function hydrateTopAnime(ids: number[]): Promise<AnimeCardData[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: schema.anime.id,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      coverColor: schema.anime.coverColor,
      format: schema.anime.format,
      episodes: schema.anime.episodes,
      seasonYear: schema.anime.seasonYear,
      averageScore: schema.anime.averageScore,
    })
    .from(schema.anime)
    .where(inArray(schema.anime.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => (byId.has(id) ? [byId.get(id) as AnimeCardData] : []));
}

async function toSummary(row: {
  periodKey: string;
  episodesWatched: number;
  hoursWatched: number;
  topGenre: string | null;
  topAnimeIds: number[];
  mostActiveWeekday: number | null;
  streakDays: number;
  xpEarned: number;
  computedAt: Date;
}): Promise<WrappedSummary> {
  return {
    periodKey: row.periodKey,
    episodesWatched: row.episodesWatched,
    hoursWatched: row.hoursWatched,
    topGenre: row.topGenre,
    topAnime: await hydrateTopAnime(row.topAnimeIds),
    mostActiveWeekday: row.mostActiveWeekday,
    streakDays: row.streakDays,
    xpEarned: row.xpEarned,
    computedAt: row.computedAt.toISOString(),
  };
}

async function getCached(userId: string, periodKey: string) {
  const [row] = await db
    .select(summaryCols)
    .from(schema.wrappedSummary)
    .where(and(eq(schema.wrappedSummary.userId, userId), eq(schema.wrappedSummary.periodKey, periodKey)))
    .limit(1);
  return row ?? null;
}

/** Bu dönemde hiç etkinlik yoksa `null` döner (arayüz "bu ay için Wrapped'ın yok" gösterir). */
export async function getOrComputeWrapped(userId: string, periodKey: string): Promise<WrappedSummary | null> {
  const cached = await getCached(userId, periodKey);
  if (cached) return toSummary(cached);

  const range = monthRangeFor(periodKey);
  const computed = await computeWrapped(userId, range);
  if (computed.episodesWatched === 0) return null;

  const [row] = await db
    .insert(schema.wrappedSummary)
    .values({ userId, periodKey, ...computed })
    .onConflictDoNothing({ target: [schema.wrappedSummary.userId, schema.wrappedSummary.periodKey] })
    .returning(summaryCols);

  // Eşzamanlı iki istek aynı anda hesaplarsa `onConflictDoNothing` boş döner; o zaman az önce
  // yazılan satırı okuyup döneriz (idempotent: sonuç ikisi için de aynıdır).
  const finalRow = row ?? (await getCached(userId, periodKey));
  if (!finalRow) throw new Error("Wrapped hesaplanamadı.");
  return toSummary(finalRow);
}

/**
 * İçinde bulunulan ayın özeti: ay devam ettiği için her ziyarette yeniden hesaplanır ve
 * önbelleğe yazılır (satır güncellenir). Ay kapandığında son hâli kalır.
 */
export async function getLiveWrapped(userId: string, periodKey: string): Promise<WrappedSummary | null> {
  const computed = await computeWrapped(userId, monthRangeFor(periodKey));
  if (computed.episodesWatched === 0) return null;

  const [row] = await db
    .insert(schema.wrappedSummary)
    .values({ userId, periodKey, ...computed })
    .onConflictDoUpdate({
      target: [schema.wrappedSummary.userId, schema.wrappedSummary.periodKey],
      set: { ...computed, computedAt: sql`now()` },
    })
    .returning(summaryCols);

  if (!row) throw new Error("Wrapped hesaplanamadı.");
  return toSummary(row);
}

interface ComputedFields {
  episodesWatched: number;
  hoursWatched: number;
  topGenre: string | null;
  topAnimeIds: number[];
  mostActiveWeekday: number | null;
  streakDays: number;
  xpEarned: number;
}

async function computeWrapped(userId: string, range: MonthRange): Promise<ComputedFields> {
  const inRange = and(
    eq(schema.watchProgress.userId, userId),
    eq(schema.watchProgress.completed, true),
    gte(schema.watchProgress.updatedAt, range.start),
    lt(schema.watchProgress.updatedAt, range.end),
  );

  const [totals] = await db
    .select({
      episodes: sql<number>`count(*)::int`,
      hours: sql<number>`coalesce(sum(${schema.watchProgress.durationSec}), 0)::float / 3600`,
    })
    .from(schema.watchProgress)
    .where(inRange);

  // `unnest(...)` bir dizi sütunu satırlara açar; Drizzle'ın zincirlenebilir sorgu oluşturucusu bunu
  // doğal desteklemediği için burada HAM SQL kullanılıyor (parametreler yine de bağlanmış/kaçışlanmıştır).
  const topGenreResult = await db.execute<{ genre: string; n: number }>(sql`
    select genre, count(*)::int as n
    from watch_progress wp
    join anime a on a.id = wp.anime_id
    cross join lateral unnest(a.genres) as genre
    where wp.user_id = ${userId}
      and wp.completed = true
      and wp.updated_at >= ${range.start}
      and wp.updated_at < ${range.end}
    group by genre
    order by n desc
    limit 1
  `);
  const topGenreRow = topGenreResult.rows[0] ?? null;

  const topAnimeRows = await db
    .select({ animeId: schema.watchProgress.animeId, n: sql<number>`count(*)::int` })
    .from(schema.watchProgress)
    .where(inRange)
    .groupBy(schema.watchProgress.animeId)
    .orderBy(sql`count(*) desc`)
    .limit(3);

  const [activeDayRow] = await db
    .select({
      weekday: sql<number>`extract(isodow from ${schema.watchProgress.updatedAt})::int - 1`,
      n: sql<number>`count(*)::int`,
    })
    .from(schema.watchProgress)
    .where(inRange)
    .groupBy(sql`extract(isodow from ${schema.watchProgress.updatedAt})`)
    .orderBy(sql`count(*) desc`)
    .limit(1);

  const dayRows = await db
    .selectDistinct({ day: sql<string>`to_char(${schema.watchProgress.updatedAt}, 'YYYY-MM-DD')` })
    .from(schema.watchProgress)
    .where(inRange);

  const [xpRow] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.xpEvent.amount}), 0)::int` })
    .from(schema.xpEvent)
    .where(and(eq(schema.xpEvent.userId, userId), gte(schema.xpEvent.createdAt, range.start), lt(schema.xpEvent.createdAt, range.end)));

  return {
    episodesWatched: totals?.episodes ?? 0,
    hoursWatched: Math.round((totals?.hours ?? 0) * 10) / 10,
    topGenre: topGenreRow?.genre ?? null,
    topAnimeIds: topAnimeRows.map((row) => row.animeId),
    mostActiveWeekday: activeDayRow?.weekday ?? null,
    streakDays: longestConsecutiveRun(dayRows.map((row) => row.day)),
    xpEarned: xpRow?.total ?? 0,
  };
}

/** Yalnızca hedef kullanıcı Wrapped'ını herkese açık yaptıysa döner; aksi halde `null` (varlığı bile sızdırılmaz). */
export async function getPublicWrapped(targetUserId: string, periodKey: string): Promise<WrappedSummary | null> {
  const [row] = await db.select({ wrappedPublic: schema.user.wrappedPublic }).from(schema.user).where(eq(schema.user.id, targetUserId)).limit(1);
  if (!row?.wrappedPublic) return null;
  // İçinde bulunulan ay değişmeye devam ettiği için her seferinde taze hesaplanır.
  return getLiveWrapped(targetUserId, periodKey);
}

export async function setWrappedPublic(userId: string, isPublic: boolean): Promise<void> {
  await db.update(schema.user).set({ wrappedPublic: isPublic, updatedAt: sql`now()` }).where(eq(schema.user.id, userId));
}
