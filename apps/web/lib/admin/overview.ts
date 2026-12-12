import "server-only";

import { db, eq, isNull, schema, sql } from "@serialanime/db";

export interface AdminCounters {
  anime: number | null;
  posts: number | null;
  users: number | null;
  comments: number | null;
  reviews: number | null;
  lists: number | null;
  openReports: number | null;
  openDmca: number | null;
  openBugs: number | null;
  /** Kapak/özet verisi eksik kayıt (AniList hidrasyonu bekleyenler). */
  missingCovers: number | null;
  newUsers7d: number | null;
  newPosts7d: number | null;
}

async function count(query: Promise<Array<{ n: number }>>): Promise<number | null> {
  try {
    const [row] = await query;
    return row?.n ?? 0;
  } catch {
    return null;
  }
}

/** Yönetim paneli göstergeleri: her sorgu ayrı yakalanır, biri düşerse yalnızca o kutu boş kalır. */
export async function getAdminCounters(): Promise<AdminCounters> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [anime, posts, users, comments, reviews, lists, openReports, openDmca, openBugs, missingCovers, newUsers7d, newPosts7d] = await Promise.all([
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.anime)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.post).where(isNull(schema.post.deletedAt))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.user)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.comment).where(isNull(schema.comment.deletedAt))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.animeReview)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.customList)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.report).where(eq(schema.report.status, "pending"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.dmcaRequest).where(eq(schema.dmcaRequest.status, "pending"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.bugReport).where(eq(schema.bugReport.status, "open"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.anime).where(isNull(schema.anime.coverUrl))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(sql`${schema.user.createdAt} >= ${sevenDaysAgo}`)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.post).where(sql`${schema.post.createdAt} >= ${sevenDaysAgo} and ${schema.post.deletedAt} is null`)),
  ]);

  return { anime, posts, users, comments, reviews, lists, openReports, openDmca, openBugs, missingCovers, newUsers7d, newPosts7d };
}