import "server-only";

import { db, eq, isNull, schema, sql } from "@serialanime/db";

export interface AdminCounters {
  anime: number | null;
  posts: number | null;
  users: number | null;
  openReports: number | null;
  openDmca: number | null;
  openBugs: number | null;
  /** Kapak/özet verisi eksik kayıt (AniList hidrasyonu bekleyenler). */
  missingCovers: number | null;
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
  const [anime, posts, users, openReports, openDmca, openBugs, missingCovers] = await Promise.all([
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.anime)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.post).where(isNull(schema.post.deletedAt))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.user)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.report).where(eq(schema.report.status, "pending"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.dmcaRequest).where(eq(schema.dmcaRequest.status, "pending"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.bugReport).where(eq(schema.bugReport.status, "open"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(schema.anime).where(isNull(schema.anime.coverUrl))),
  ]);

  return { anime, posts, users, openReports, openDmca, openBugs, missingCovers };
}
