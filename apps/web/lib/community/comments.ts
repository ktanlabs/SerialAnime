import "server-only";

import { and, count, db, desc, eq, gte, isNull, schema, sql } from "@serialanime/db";
import {
  buildCommentTree,
  pruneDeletedComments,
  resolveReplyParent,
  type CommentTreeNode,
} from "@serialanime/shared";
import { awardDailyCappedXp, recordQuestEvent } from "@/lib/engagement/gamification";

const LIST_LIMIT = 400;
const BURST_LIMIT = 5; // 60 sn içinde
const HOURLY_LIMIT = 40;

export interface CommentAuthor {
  id: string;
  username: string | null;
}

export interface CommentFlat {
  id: string;
  parentId: string | null;
  depth: number;
  body: string;
  isSpoiler: boolean;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  author: CommentAuthor | null;
  mine: boolean;
}

export type CommentNode = CommentTreeNode<CommentFlat>;

function episodeCondition(episode: number | null) {
  return episode === null ? isNull(schema.comment.episodeNumber) : eq(schema.comment.episodeNumber, episode);
}

export async function listComments(params: {
  animeId: number;
  episode: number | null;
  viewerUserId: string | null;
}): Promise<CommentNode[]> {
  const rows = await db
    .select({
      id: schema.comment.id,
      parentId: schema.comment.parentId,
      depth: schema.comment.depth,
      body: schema.comment.body,
      isSpoiler: schema.comment.isSpoiler,
      createdAt: schema.comment.createdAt,
      editedAt: schema.comment.editedAt,
      deletedAt: schema.comment.deletedAt,
      authorId: schema.user.id,
      username: schema.user.username,
    })
    .from(schema.comment)
    .innerJoin(schema.user, eq(schema.comment.userId, schema.user.id))
    .where(and(eq(schema.comment.animeId, params.animeId), episodeCondition(params.episode)))
    .orderBy(desc(schema.comment.createdAt))
    .limit(LIST_LIMIT);

  const flat: CommentFlat[] = rows.map((row) => {
    const deleted = row.deletedAt !== null;
    return {
      id: row.id,
      parentId: row.parentId,
      depth: row.depth,
      // Silinmiş yorumun metni ve yazarı istemciye HİÇ gönderilmez.
      body: deleted ? "" : row.body,
      isSpoiler: row.isSpoiler,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      deleted,
      author: deleted ? null : { id: row.authorId, username: row.username },
      mine: !deleted && params.viewerUserId !== null && row.authorId === params.viewerUserId,
    };
  });

  return pruneDeletedComments(buildCommentTree(flat));
}

export type CreateCommentResult =
  | { ok: true; comment: CommentFlat }
  | { ok: false; error: "rate_limited" | "parent_invalid" };

export async function createComment(params: {
  user: { id: string; username: string | null };
  animeId: number;
  episode: number | null;
  parentId: string | null;
  body: string;
  isSpoiler: boolean;
}): Promise<CreateCommentResult> {
  const now = Date.now();
  const [burst] = await db
    .select({ n: count() })
    .from(schema.comment)
    .where(and(eq(schema.comment.userId, params.user.id), gte(schema.comment.createdAt, new Date(now - 60_000))));
  const [hourly] = await db
    .select({ n: count() })
    .from(schema.comment)
    .where(and(eq(schema.comment.userId, params.user.id), gte(schema.comment.createdAt, new Date(now - 3_600_000))));
  if ((burst?.n ?? 0) >= BURST_LIMIT || (hourly?.n ?? 0) >= HOURLY_LIMIT) {
    return { ok: false, error: "rate_limited" };
  }

  let parentId: string | null = null;
  let depth = 0;
  if (params.parentId) {
    const [parent] = await db
      .select({
        id: schema.comment.id,
        parentId: schema.comment.parentId,
        depth: schema.comment.depth,
        animeId: schema.comment.animeId,
        episodeNumber: schema.comment.episodeNumber,
        deletedAt: schema.comment.deletedAt,
      })
      .from(schema.comment)
      .where(eq(schema.comment.id, params.parentId))
      .limit(1);

    // Yanıt, aynı anime ve aynı bölümdeki, silinmemiş bir yoruma verilebilir.
    if (!parent || parent.deletedAt || parent.animeId !== params.animeId || parent.episodeNumber !== params.episode) {
      return { ok: false, error: "parent_invalid" };
    }
    ({ parentId, depth } = resolveReplyParent(parent));
  }

  const [created] = await db
    .insert(schema.comment)
    .values({
      animeId: params.animeId,
      episodeNumber: params.episode,
      userId: params.user.id,
      parentId,
      depth,
      body: params.body,
      isSpoiler: params.isSpoiler,
    })
    .returning();

  if (!created) throw new Error("Yorum kaydedilemedi.");

  await Promise.all([
    awardDailyCappedXp(params.user.id, "comment_created", 3, 5, created.id),
    recordQuestEvent(params.user.id, "comment_created", `comment_created:${created.id}`),
  ]);

  return {
    ok: true,
    comment: {
      id: created.id,
      parentId: created.parentId,
      depth: created.depth,
      body: created.body,
      isSpoiler: created.isSpoiler,
      createdAt: created.createdAt.toISOString(),
      editedAt: null,
      deleted: false,
      author: { id: params.user.id, username: params.user.username },
      mine: true,
    },
  };
}

/** Yorumu yumuşak siler. Yalnızca sahibi silebilir (moderatör silme Faz 7'de). */
export async function softDeleteOwnComment(userId: string, commentId: string): Promise<boolean> {
  const updated = await db
    .update(schema.comment)
    .set({ deletedAt: sql`now()` })
    .where(and(eq(schema.comment.id, commentId), eq(schema.comment.userId, userId), isNull(schema.comment.deletedAt)))
    .returning({ id: schema.comment.id });
  return updated.length > 0;
}
