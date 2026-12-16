import "server-only";

import { db, desc, eq, isNull, schema, sql } from "@serialanime/db";

const DAY_MS = 24 * 60 * 60 * 1000;

async function safe<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

async function scalar(query: Promise<Array<{ n: number }>>): Promise<number> {
  const [row] = await query;
  return row?.n ?? 0;
}

export interface AnalyticsDay {
  date: string;
  label: string;
  users: number;
  posts: number;
  watched: number;
}

export interface AnalyticsTopAnime {
  id: number;
  title: string;
  slug: string;
  coverUrl: string | null;
  views: number;
}

export interface AnalyticsTopPost {
  id: string;
  body: string;
  username: string | null;
  likes: number;
}

export interface AnalyticsRecentUser {
  username: string | null;
  name: string;
  createdAt: string;
}

export interface AnalyticsRecentReview {
  id: string;
  title: string;
  slug: string;
  score: number;
  body: string;
  username: string | null;
  createdAt: string;
}

export interface AnalyticsOverview {
  users: number;
  newUsers7d: number;
  newUsers30d: number;
  activeViewers7d: number;
  posts7d: number;
  comments7d: number;
  anime: number;
  watchRecords: number;
  completedEpisodes: number;
  activeSanctions: number;
  days: AnalyticsDay[];
  topAnime: AnalyticsTopAnime[];
  topPosts: AnalyticsTopPost[];
  recentUsers: AnalyticsRecentUser[];
  recentReviews: AnalyticsRecentReview[];
}

/**
 * Yönetim analitiği: büyüme, etkileşim ve izleme verileri. Her sorgu ayrı yakalanır;
 * biri düşerse yalnızca ilgili blok boş kalır, sayfa açılmaya devam eder.
 */
export async function getAnalyticsOverview(): Promise<AnalyticsOverview> {
  const sevenDaysAgo = new Date(Date.now() - 7 * DAY_MS);
  const thirtyDaysAgo = new Date(Date.now() - 30 * DAY_MS);
  const fourteenDaysAgo = new Date(Date.now() - 13 * DAY_MS);

  const [
    users,
    newUsers7d,
    newUsers30d,
    activeViewers7d,
    posts7d,
    comments7d,
    anime,
    watchRecords,
    completedEpisodes,
    activeSanctions,
  ] = await Promise.all([
    safe(() => scalar(db.select({ n: sql<number>`count(*)::int` }).from(schema.user)), 0),
    safe(() => scalar(db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(sql`${schema.user.createdAt} >= ${sevenDaysAgo}`)), 0),
    safe(() => scalar(db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(sql`${schema.user.createdAt} >= ${thirtyDaysAgo}`)), 0),
    safe(
      () =>
        scalar(
          db
            .select({ n: sql<number>`count(distinct ${schema.watchProgress.userId})::int` })
            .from(schema.watchProgress)
            .where(sql`${schema.watchProgress.updatedAt} >= ${sevenDaysAgo}`),
        ),
      0,
    ),
    safe(
      () =>
        scalar(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(schema.post)
            .where(sql`${schema.post.createdAt} >= ${sevenDaysAgo} and ${schema.post.deletedAt} is null`),
        ),
      0,
    ),
    safe(
      () =>
        scalar(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(schema.comment)
            .where(sql`${schema.comment.createdAt} >= ${sevenDaysAgo} and ${schema.comment.deletedAt} is null`),
        ),
      0,
    ),
    safe(() => scalar(db.select({ n: sql<number>`count(*)::int` }).from(schema.anime)), 0),
    safe(() => scalar(db.select({ n: sql<number>`count(*)::int` }).from(schema.watchProgress)), 0),
    safe(
      () =>
        scalar(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(schema.watchProgress)
            .where(sql`${schema.watchProgress.completed} = true`),
        ),
      0,
    ),
    safe(
      () =>
        scalar(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(schema.userSanction)
            .where(
              sql`${schema.userSanction.revokedAt} is null and (${schema.userSanction.expiresAt} is null or ${schema.userSanction.expiresAt} > now())`,
            ),
        ),
      0,
    ),
  ]);

  const [userSeries, postSeries, watchSeries] = await Promise.all([
    safe(
      () =>
        db
          .select({
            day: sql<string>`to_char(${schema.user.createdAt}, 'YYYY-MM-DD')`,
            n: sql<number>`count(*)::int`,
          })
          .from(schema.user)
          .where(sql`${schema.user.createdAt} >= ${fourteenDaysAgo}`)
          .groupBy(sql`to_char(${schema.user.createdAt}, 'YYYY-MM-DD')`),
      [],
    ),
    safe(
      () =>
        db
          .select({
            day: sql<string>`to_char(${schema.post.createdAt}, 'YYYY-MM-DD')`,
            n: sql<number>`count(*)::int`,
          })
          .from(schema.post)
          .where(sql`${schema.post.createdAt} >= ${fourteenDaysAgo} and ${schema.post.deletedAt} is null`)
          .groupBy(sql`to_char(${schema.post.createdAt}, 'YYYY-MM-DD')`),
      [],
    ),
    safe(
      () =>
        db
          .select({
            day: sql<string>`to_char(${schema.watchProgress.updatedAt}, 'YYYY-MM-DD')`,
            n: sql<number>`count(*)::int`,
          })
          .from(schema.watchProgress)
          .where(sql`${schema.watchProgress.updatedAt} >= ${fourteenDaysAgo}`)
          .groupBy(sql`to_char(${schema.watchProgress.updatedAt}, 'YYYY-MM-DD')`),
      [],
    ),
  ]);

  const byDay = (rows: Array<{ day: string; n: number }>) => new Map(rows.map((row) => [row.day, row.n]));
  const userMap = byDay(userSeries);
  const postMap = byDay(postSeries);
  const watchMap = byDay(watchSeries);

  const days: AnalyticsDay[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * DAY_MS);
    const key = date.toISOString().slice(0, 10);
    days.push({
      date: key,
      label: date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" }),
      users: userMap.get(key) ?? 0,
      posts: postMap.get(key) ?? 0,
      watched: watchMap.get(key) ?? 0,
    });
  }

  const [topAnime, topPosts, recentUsers, recentReviews] = await Promise.all([
    safe(
      () =>
        db
          .select({
            id: schema.anime.id,
            title: schema.anime.displayTitle,
            slug: schema.anime.slug,
            coverUrl: schema.anime.coverUrl,
            views: sql<number>`count(*)::int`,
          })
          .from(schema.watchProgress)
          .innerJoin(schema.anime, eq(schema.watchProgress.animeId, schema.anime.id))
          .groupBy(schema.anime.id, schema.anime.displayTitle, schema.anime.slug, schema.anime.coverUrl)
          .orderBy(sql`count(*) desc`)
          .limit(8),
      [] as AnalyticsTopAnime[],
    ),
    safe(
      () =>
        db
          .select({
            id: schema.post.id,
            body: schema.post.body,
            username: schema.user.username,
            likes: sql<number>`count(${schema.postLike.userId})::int`,
          })
          .from(schema.post)
          .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
          .leftJoin(schema.postLike, eq(schema.postLike.postId, schema.post.id))
          .where(isNull(schema.post.deletedAt))
          .groupBy(schema.post.id, schema.post.body, schema.user.username)
          .orderBy(sql`count(${schema.postLike.userId}) desc, max(${schema.post.createdAt}) desc`)
          .limit(5),
      [] as AnalyticsTopPost[],
    ),
    safe(
      async () => {
        const rows = await db
          .select({ username: schema.user.username, name: schema.user.name, createdAt: schema.user.createdAt })
          .from(schema.user)
          .orderBy(desc(schema.user.createdAt))
          .limit(6);
        return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
      },
      [] as AnalyticsRecentUser[],
    ),
    safe(
      async () => {
        const rows = await db
          .select({
            id: schema.animeReview.id,
            title: schema.anime.displayTitle,
            slug: schema.anime.slug,
            score: schema.animeReview.score,
            body: schema.animeReview.body,
            username: schema.user.username,
            createdAt: schema.animeReview.createdAt,
          })
          .from(schema.animeReview)
          .innerJoin(schema.anime, eq(schema.animeReview.animeId, schema.anime.id))
          .innerJoin(schema.user, eq(schema.animeReview.userId, schema.user.id))
          .orderBy(desc(schema.animeReview.createdAt))
          .limit(5);
        return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
      },
      [] as AnalyticsRecentReview[],
    ),
  ]);

  return {
    users,
    newUsers7d,
    newUsers30d,
    activeViewers7d,
    posts7d,
    comments7d,
    anime,
    watchRecords,
    completedEpisodes,
    activeSanctions,
    days,
    topAnime,
    topPosts,
    recentUsers,
    recentReviews,
  };
}
