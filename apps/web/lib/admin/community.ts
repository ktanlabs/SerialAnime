import "server-only";

import { and, db, desc, eq, ilike, isNotNull, isNull, or, schema, sql } from "@serialanime/db";
import { writeAuditLog } from "@/lib/moderation/audit";

export type CommunityItemType = "post" | "comment";

export interface AdminCommunityItem {
  id: string;
  type: CommunityItemType;
  body: string;
  authorUsername: string | null;
  authorId: string | null;
  createdAt: string;
  removed: boolean;
  context: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CommunityFilter {
  type?: "all" | CommunityItemType;
  status?: "all" | "visible" | "removed";
  q?: string;
  limit?: number;
}

export async function listAdminCommunityContent(filter: CommunityFilter = {}): Promise<AdminCommunityItem[]> {
  const type = filter.type ?? "all";
  const status = filter.status ?? "all";
  const term = (filter.q ?? "").trim().slice(0, 80);
  const limit = Math.min(Math.max(filter.limit ?? 50, 1), 100);

  const items: AdminCommunityItem[] = [];

  if (type === "all" || type === "post") {
    const conditions = [];
    if (term) conditions.push(or(ilike(schema.post.body, `%${term}%`), ilike(schema.user.username, `%${term}%`)));
    if (status === "visible") conditions.push(isNull(schema.post.deletedAt));
    if (status === "removed") conditions.push(isNotNull(schema.post.deletedAt));

    const rows = await db
      .select({
        id: schema.post.id,
        body: schema.post.body,
        authorId: schema.post.authorId,
        authorUsername: schema.user.username,
        createdAt: schema.post.createdAt,
        deletedAt: schema.post.deletedAt,
      })
      .from(schema.post)
      .leftJoin(schema.user, eq(schema.post.authorId, schema.user.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.post.createdAt))
      .limit(limit);

    items.push(
      ...rows.map((row) => ({
        id: row.id,
        type: "post" as const,
        body: row.body,
        authorId: row.authorId,
        authorUsername: row.authorUsername,
        createdAt: row.createdAt.toISOString(),
        removed: row.deletedAt !== null,
        context: null,
      })),
    );
  }

  if (type === "all" || type === "comment") {
    const conditions = [];
    if (term) conditions.push(or(ilike(schema.comment.body, `%${term}%`), ilike(schema.user.username, `%${term}%`)));
    if (status === "visible") conditions.push(isNull(schema.comment.deletedAt));
    if (status === "removed") conditions.push(isNotNull(schema.comment.deletedAt));

    const rows = await db
      .select({
        id: schema.comment.id,
        body: schema.comment.body,
        userId: schema.comment.userId,
        authorUsername: schema.user.username,
        createdAt: schema.comment.createdAt,
        deletedAt: schema.comment.deletedAt,
        animeTitle: schema.anime.displayTitle,
        episodeNumber: schema.comment.episodeNumber,
      })
      .from(schema.comment)
      .leftJoin(schema.user, eq(schema.comment.userId, schema.user.id))
      .leftJoin(schema.anime, eq(schema.comment.animeId, schema.anime.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.comment.createdAt))
      .limit(limit);

    items.push(
      ...rows.map((row) => ({
        id: row.id,
        type: "comment" as const,
        body: row.body,
        authorId: row.userId,
        authorUsername: row.authorUsername,
        createdAt: row.createdAt.toISOString(),
        removed: row.deletedAt !== null,
        context: row.animeTitle ? `${row.animeTitle}${row.episodeNumber ? ` · Bölüm ${row.episodeNumber}` : ""}` : null,
      })),
    );
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return items.slice(0, limit);
}

export type ModerateContentResult = { ok: true } | { ok: false; error: "invalid_body" | "not_found" };

export async function moderateCommunityContent(params: {
  actorId: string;
  type: string;
  id: string;
  action: "remove" | "restore";
}): Promise<ModerateContentResult> {
  if ((params.type !== "post" && params.type !== "comment") || !UUID_RE.test(params.id)) {
    return { ok: false, error: "invalid_body" };
  }

  const now = new Date();
  const updated =
    params.type === "post"
      ? await db
          .update(schema.post)
          .set({ deletedAt: params.action === "remove" ? now : null })
          .where(eq(schema.post.id, params.id))
          .returning({ id: schema.post.id })
      : await db
          .update(schema.comment)
          .set({ deletedAt: params.action === "remove" ? now : null })
          .where(eq(schema.comment.id, params.id))
          .returning({ id: schema.comment.id });
  if (updated.length === 0) return { ok: false, error: "not_found" };

  await writeAuditLog({
    actorId: params.actorId,
    action: params.type === "post" ? `post.${params.action}` : `comment.${params.action}`,
    targetType: params.type,
    targetId: params.id,
  });
  return { ok: true };
}

/** Panel üst şeridi için topluluk sayaçları. */
export async function getCommunityModerationCounts(): Promise<{ posts: number; comments: number; removedPosts: number; removedComments: number }> {
  const [row] = await db
    .select({
      posts: sql<number>`(select count(*)::int from ${schema.post} where ${schema.post.deletedAt} is null)`,
      comments: sql<number>`(select count(*)::int from ${schema.comment} where ${schema.comment.deletedAt} is null)`,
      removedPosts: sql<number>`(select count(*)::int from ${schema.post} where ${schema.post.deletedAt} is not null)`,
      removedComments: sql<number>`(select count(*)::int from ${schema.comment} where ${schema.comment.deletedAt} is not null)`,
    })
    .from(sql`(select 1) as one`);
  return {
    posts: row?.posts ?? 0,
    comments: row?.comments ?? 0,
    removedPosts: row?.removedPosts ?? 0,
    removedComments: row?.removedComments ?? 0,
  };
}
