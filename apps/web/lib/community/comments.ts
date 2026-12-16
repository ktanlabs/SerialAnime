import "server-only";

import { and, count, db, desc, eq, gte, isNull, schema, sql } from "@serialanime/db";
import {
  buildCommentTree,
  pruneDeletedComments,
  resolveReplyParent,
  type CommentTreeNode,
} from "@serialanime/shared";
import { awardDailyCappedXp, recordQuestEvent } from "@/lib/engagement/gamification";
import { canViewAuthorContent, createNotification } from "@/lib/community/social";

const LIST_LIMIT = 400;
const BURST_LIMIT = 5; // 60 sn içinde
const HOURLY_LIMIT = 40;

export interface CommentAuthor {
  id: string;
  username: string | null;
  image: string | null;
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
  likeCount: number;
  likedByMe: boolean;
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
      image: schema.user.image,
      authorIsPrivate: schema.user.isPrivate,
      likeCount: sql<number>`(select count(*)::int from ${schema.commentLike} where ${schema.commentLike.commentId} = ${schema.comment.id})`,
      likedByMe: params.viewerUserId
        ? sql<boolean>`exists (select 1 from ${schema.commentLike} where ${schema.commentLike.commentId} = ${schema.comment.id} and ${schema.commentLike.userId} = ${params.viewerUserId})`
        : sql<boolean>`false`,
    })
    .from(schema.comment)
    .innerJoin(schema.user, eq(schema.comment.userId, schema.user.id))
    .where(and(eq(schema.comment.animeId, params.animeId), episodeCondition(params.episode)))
    .orderBy(desc(schema.comment.createdAt))
    .limit(LIST_LIMIT);

  // Gizli hesap sahiplerinin yorumları yalnızca takip/takipçi ilişkisi olan izleyiciye görünür.
  const visibility = new Map<string, boolean>();
  await Promise.all(
    [...new Set(rows.filter((row) => row.authorIsPrivate).map((row) => row.authorId))].map(async (authorId) => {
      visibility.set(authorId, await canViewAuthorContent(params.viewerUserId, authorId, true));
    }),
  );
  const visibleRows = rows.filter((row) => !row.authorIsPrivate || visibility.get(row.authorId) === true);

  const flat: CommentFlat[] = visibleRows.map((row) => {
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
      author: deleted ? null : { id: row.authorId, username: row.username, image: row.image },
      mine: !deleted && params.viewerUserId !== null && row.authorId === params.viewerUserId,
      likeCount: deleted ? 0 : row.likeCount,
      likedByMe: !deleted && row.likedByMe,
    };
  });

  return pruneDeletedComments(buildCommentTree(flat));
}

export type CreateCommentResult =
  | { ok: true; comment: CommentFlat }
  | { ok: false; error: "rate_limited" | "parent_invalid" };

export async function createComment(params: {
  user: { id: string; username: string | null; image: string | null };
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
  let parentAuthorId: string | null = null;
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
        userId: schema.comment.userId,
      })
      .from(schema.comment)
      .where(eq(schema.comment.id, params.parentId))
      .limit(1);

    // Yanıt, aynı anime ve aynı bölümdeki, silinmemiş bir yoruma verilebilir.
    if (!parent || parent.deletedAt || parent.animeId !== params.animeId || parent.episodeNumber !== params.episode) {
      return { ok: false, error: "parent_invalid" };
    }
    ({ parentId, depth } = resolveReplyParent(parent));
    parentAuthorId = parent.userId;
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
    parentAuthorId && parentAuthorId !== params.user.id
      ? createNotification({
          userId: parentAuthorId,
          type: "comment",
          actorId: params.user.id,
          targetType: "anime",
          targetId: String(params.animeId),
        }).catch(() => undefined)
      : Promise.resolve(),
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
      author: { id: params.user.id, username: params.user.username, image: params.user.image },
      mine: true,
      likeCount: 0,
      likedByMe: false,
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

export type EditCommentResult = { ok: true; editedAt: string } | { ok: false; error: "not_found" };

/** Yorumu düzenler. Yalnızca sahibi, silinmemiş yorumu düzenleyebilir; `editedAt` işaretlenir ("düzenlendi"). */
export async function editOwnComment(userId: string, commentId: string, body: string, isSpoiler: boolean): Promise<EditCommentResult> {
  const [updated] = await db
    .update(schema.comment)
    .set({ body, isSpoiler, editedAt: sql`now()` })
    .where(and(eq(schema.comment.id, commentId), eq(schema.comment.userId, userId), isNull(schema.comment.deletedAt)))
    .returning({ editedAt: schema.comment.editedAt });
  if (!updated?.editedAt) return { ok: false, error: "not_found" };
  return { ok: true, editedAt: updated.editedAt.toISOString() };
}

export type SetCommentLikeResult = { ok: true; likeCount: number } | { ok: false; error: "not_found" };

/** Yorumu beğenir / beğeniyi geri alır (idempotent). Silinmiş yorum beğenilemez. */
export async function setCommentLike(userId: string, commentId: string, liked: boolean): Promise<SetCommentLikeResult> {
  const [target] = await db
    .select({ id: schema.comment.id, authorId: schema.comment.userId })
    .from(schema.comment)
    .where(and(eq(schema.comment.id, commentId), isNull(schema.comment.deletedAt)))
    .limit(1);
  if (!target) return { ok: false, error: "not_found" };

  if (liked) {
    const inserted = await db
      .insert(schema.commentLike)
      .values({ commentId, userId })
      .onConflictDoNothing()
      .returning({ userId: schema.commentLike.userId });
    if (inserted.length > 0 && target.authorId !== userId) {
      await createNotification({
        userId: target.authorId,
        type: "comment_like",
        actorId: userId,
        targetType: "comment",
        targetId: commentId,
      }).catch(() => undefined);
    }
  } else {
    await db.delete(schema.commentLike).where(and(eq(schema.commentLike.commentId, commentId), eq(schema.commentLike.userId, userId)));
  }

  const [row] = await db.select({ n: count() }).from(schema.commentLike).where(eq(schema.commentLike.commentId, commentId));
  return { ok: true, likeCount: row?.n ?? 0 };
}
