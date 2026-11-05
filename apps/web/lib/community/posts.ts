import "server-only";

import { and, count, db, desc, eq, inArray, isNull, or, schema, sql } from "@serialanime/db";
import { extractHashtags, extractMentions } from "@serialanime/shared";
import { awardDailyCappedXp, recordQuestEvent } from "@/lib/engagement/gamification";
import { createNotification, isBlockedEitherWay } from "@/lib/community/social";

const BURST_LIMIT = 5; // 60 sn
const HOURLY_LIMIT = 60;

export interface PostAuthor {
  id: string;
  username: string | null;
}

export interface PostDto {
  id: string;
  author: PostAuthor;
  body: string;
  parentId: string | null;
  createdAt: string;
  editedAt: string | null;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  liked: boolean;
  bookmarked: boolean;
  reposted: boolean;
  /** Bu bir yeniden paylaşımsa, orijinal gönderi (tek seviye — repost'un repost'u desteklenmez). */
  repostOf: Omit<PostDto, "repostOf"> | null;
}

const authorCols = { id: schema.user.id, username: schema.user.username };

/** Bir dizi gönderi satırını, sayaç ve izleyici-etkileşimi bilgisiyle `PostDto`'ya çevirir (N+1 sorgu yapmaz). */
async function hydrate(
  rows: Array<{
    id: string;
    body: string;
    parentId: string | null;
    createdAt: Date;
    editedAt: Date | null;
    author: PostAuthor;
    repostOfId: string | null;
  }>,
  viewerId: string | null,
): Promise<PostDto[]> {
  if (rows.length === 0) return [];

  const originalIds = rows.map((r) => r.repostOfId).filter((id): id is string => id !== null);
  const originals = originalIds.length > 0 ? await fetchByIds(originalIds, viewerId) : new Map<string, PostDto>();

  const allIds = [...rows.map((r) => r.id), ...originalIds];
  const [counts, likedSet, bookmarkedSet, repostedSet] = await Promise.all([
    countsFor(allIds),
    viewerId ? likedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
    viewerId ? bookmarkedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
    viewerId ? repostedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
  ]);

  const toDto = (row: (typeof rows)[number]): PostDto => {
    const id = row.id;
    const c = counts.get(id) ?? { likeCount: 0, replyCount: 0, repostCount: 0 };
    return {
      id,
      author: row.author,
      body: row.body,
      parentId: row.parentId,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      likeCount: c.likeCount,
      replyCount: c.replyCount,
      repostCount: c.repostCount,
      liked: likedSet.has(id),
      bookmarked: bookmarkedSet.has(id),
      reposted: repostedSet.has(id),
      repostOf: row.repostOfId ? (originals.get(row.repostOfId) ?? null) : null,
    };
  };

  return rows.map(toDto);
}

async function countsFor(ids: string[]): Promise<Map<string, { likeCount: number; replyCount: number; repostCount: number }>> {
  if (ids.length === 0) return new Map();
  const [likes, replies, reposts] = await Promise.all([
    db
      .select({ postId: schema.postLike.postId, n: count() })
      .from(schema.postLike)
      .where(inArray(schema.postLike.postId, ids))
      .groupBy(schema.postLike.postId),
    db
      .select({ parentId: schema.post.parentId, n: count() })
      .from(schema.post)
      .where(and(inArray(schema.post.parentId, ids), isNull(schema.post.deletedAt)))
      .groupBy(schema.post.parentId),
    db
      .select({ repostOfId: schema.post.repostOfId, n: count() })
      .from(schema.post)
      .where(and(inArray(schema.post.repostOfId, ids), isNull(schema.post.deletedAt)))
      .groupBy(schema.post.repostOfId),
  ]);

  const map = new Map<string, { likeCount: number; replyCount: number; repostCount: number }>();
  const ensure = (id: string) => map.get(id) ?? { likeCount: 0, replyCount: 0, repostCount: 0 };
  for (const row of likes) map.set(row.postId, { ...ensure(row.postId), likeCount: row.n });
  for (const row of replies) if (row.parentId) map.set(row.parentId, { ...ensure(row.parentId), replyCount: row.n });
  for (const row of reposts) if (row.repostOfId) map.set(row.repostOfId, { ...ensure(row.repostOfId), repostCount: row.n });
  return map;
}

async function likedBy(userId: string, postIds: string[]): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const rows = await db
    .select({ postId: schema.postLike.postId })
    .from(schema.postLike)
    .where(and(eq(schema.postLike.userId, userId), inArray(schema.postLike.postId, postIds)));
  return new Set(rows.map((r) => r.postId));
}

async function bookmarkedBy(userId: string, postIds: string[]): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const rows = await db
    .select({ postId: schema.postBookmark.postId })
    .from(schema.postBookmark)
    .where(and(eq(schema.postBookmark.userId, userId), inArray(schema.postBookmark.postId, postIds)));
  return new Set(rows.map((r) => r.postId));
}

async function repostedBy(userId: string, originalIds: string[]): Promise<Set<string>> {
  if (originalIds.length === 0) return new Set();
  const rows = await db
    .select({ repostOfId: schema.post.repostOfId })
    .from(schema.post)
    .where(and(eq(schema.post.authorId, userId), isNull(schema.post.deletedAt), inArray(schema.post.repostOfId, originalIds)));
  return new Set(rows.flatMap((r) => (r.repostOfId ? [r.repostOfId] : [])));
}

async function fetchByIds(ids: string[], viewerId: string | null): Promise<Map<string, PostDto>> {
  const rows = await db
    .select({
      id: schema.post.id,
      body: schema.post.body,
      parentId: schema.post.parentId,
      createdAt: schema.post.createdAt,
      editedAt: schema.post.editedAt,
      repostOfId: schema.post.repostOfId,
      author: authorCols,
    })
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(inArray(schema.post.id, ids), isNull(schema.post.deletedAt)));

  const dtos = await hydrate(rows, viewerId);
  return new Map(dtos.map((dto) => [dto.id, dto]));
}

/** Tek bir gönderiyi (silinmemişse) izleyiciye özel etkileşim bilgisiyle getirir. Thread sayfası için. */
export async function getPostById(postId: string, viewerId: string | null): Promise<PostDto | null> {
  const map = await fetchByIds([postId], viewerId);
  return map.get(postId) ?? null;
}

export type FeedTab = "following" | "for_you";

/**
 * `following`: yalnızca takip ettiklerinin (ve kendi) kök gönderileri, en yeni önce.
 * `for_you`: son 3 günün beğeni sayısına göre; kişiselleştirme (ilgi alanı vb.) sonraki fazda.
 * Her iki sekmede de engelli kullanıcıların gönderileri elenir.
 */
export async function listFeed(viewerId: string, tab: FeedTab, limit = 30): Promise<PostDto[]> {
  const blockedIds = db
    .select({ id: sql`case when ${schema.block.blockerId} = ${viewerId} then ${schema.block.blockedId} else ${schema.block.blockerId} end` })
    .from(schema.block)
    .where(or(eq(schema.block.blockerId, viewerId), eq(schema.block.blockedId, viewerId)));

  const base = and(isNull(schema.post.deletedAt), isNull(schema.post.parentId), sql`${schema.post.authorId} not in ${blockedIds}`);

  const rows =
    tab === "following"
      ? await db
          .select({
            id: schema.post.id,
            body: schema.post.body,
            parentId: schema.post.parentId,
            createdAt: schema.post.createdAt,
            editedAt: schema.post.editedAt,
            repostOfId: schema.post.repostOfId,
            author: authorCols,
          })
          .from(schema.post)
          .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
          .where(
            and(
              base,
              or(
                eq(schema.post.authorId, viewerId),
                sql`${schema.post.authorId} in (select ${schema.follow.followingId} from ${schema.follow} where ${schema.follow.followerId} = ${viewerId})`,
              ),
            ),
          )
          .orderBy(desc(schema.post.createdAt))
          .limit(limit)
      : await db
          .select({
            id: schema.post.id,
            body: schema.post.body,
            parentId: schema.post.parentId,
            createdAt: schema.post.createdAt,
            editedAt: schema.post.editedAt,
            repostOfId: schema.post.repostOfId,
            author: authorCols,
            score: sql<number>`(select count(*)::int from post_likes l where l.post_id = ${schema.post.id})`,
          })
          .from(schema.post)
          .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
          .where(and(base, sql`${schema.post.createdAt} > now() - interval '3 days'`))
          .orderBy(desc(sql`(select count(*) from post_likes l where l.post_id = ${schema.post.id})`), desc(schema.post.createdAt))
          .limit(limit);

  return hydrate(rows, viewerId);
}

/** Bir kullanıcının kök gönderileri (yanıt değil), profil sayfası için. Görünürlük kararı çağıran taraftadır. */
export async function listUserPosts(authorId: string, viewerId: string | null, limit = 60): Promise<PostDto[]> {
  const rows = await db
    .select({
      id: schema.post.id,
      body: schema.post.body,
      parentId: schema.post.parentId,
      createdAt: schema.post.createdAt,
      editedAt: schema.post.editedAt,
      repostOfId: schema.post.repostOfId,
      author: authorCols,
    })
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(eq(schema.post.authorId, authorId), isNull(schema.post.parentId), isNull(schema.post.deletedAt)))
    .orderBy(desc(schema.post.createdAt))
    .limit(limit);
  return hydrate(rows, viewerId);
}

export async function listReplies(parentId: string, viewerId: string | null, limit = 100): Promise<PostDto[]> {
  const rows = await db
    .select({
      id: schema.post.id,
      body: schema.post.body,
      parentId: schema.post.parentId,
      createdAt: schema.post.createdAt,
      editedAt: schema.post.editedAt,
      repostOfId: schema.post.repostOfId,
      author: authorCols,
    })
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(eq(schema.post.parentId, parentId), isNull(schema.post.deletedAt)))
    .orderBy(schema.post.createdAt)
    .limit(limit);
  return hydrate(rows, viewerId);
}

export type CreatePostResult = { ok: true; post: PostDto } | { ok: false; error: "rate_limited" | "parent_not_found" | "blocked" };

export async function createPost(params: {
  author: PostAuthor;
  body: string;
  parentId: string | null;
}): Promise<CreatePostResult> {
  const now = Date.now();
  const [burst] = await db
    .select({ n: count() })
    .from(schema.post)
    .where(and(eq(schema.post.authorId, params.author.id), sql`${schema.post.createdAt} > ${new Date(now - 60_000)}`));
  const [hourly] = await db
    .select({ n: count() })
    .from(schema.post)
    .where(and(eq(schema.post.authorId, params.author.id), sql`${schema.post.createdAt} > ${new Date(now - 3_600_000)}`));
  if ((burst?.n ?? 0) >= BURST_LIMIT || (hourly?.n ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "rate_limited" };

  let parentAuthorId: string | null = null;
  if (params.parentId) {
    const [parent] = await db
      .select({ authorId: schema.post.authorId, deletedAt: schema.post.deletedAt })
      .from(schema.post)
      .where(eq(schema.post.id, params.parentId))
      .limit(1);
    if (!parent || parent.deletedAt) return { ok: false, error: "parent_not_found" };
    if (await isBlockedEitherWay(params.author.id, parent.authorId)) return { ok: false, error: "blocked" };
    parentAuthorId = parent.authorId;
  }

  const [created] = await db
    .insert(schema.post)
    .values({ authorId: params.author.id, parentId: params.parentId, body: params.body })
    .returning();
  if (!created) throw new Error("Gönderi kaydedilemedi.");

  await Promise.all([
    parentAuthorId
      ? createNotification({ userId: parentAuthorId, type: "reply", actorId: params.author.id, targetType: "post", targetId: created.id })
      : Promise.resolve(),
    notifyMentions(created.id, params.author.id, params.body),
    awardDailyCappedXp(params.author.id, "post_created", 5, 3, created.id),
    recordQuestEvent(params.author.id, "post_created", `post_created:${created.id}`),
  ]);

  return {
    ok: true,
    post: {
      id: created.id,
      author: params.author,
      body: created.body,
      parentId: created.parentId,
      createdAt: created.createdAt.toISOString(),
      editedAt: null,
      likeCount: 0,
      replyCount: 0,
      repostCount: 0,
      liked: false,
      bookmarked: false,
      reposted: false,
      repostOf: null,
    },
  };
}

async function notifyMentions(postId: string, authorId: string, body: string): Promise<void> {
  const usernames = extractMentions(body);
  extractHashtags(body); // Faz 5: hashtag dizinleme. Şimdilik yalnızca ayrıştırılır.
  if (usernames.length === 0) return;

  const users = await db.select({ id: schema.user.id, username: schema.user.username }).from(schema.user).where(inArray(schema.user.username, usernames));
  await Promise.all(
    users.map(async (u) => {
      await db.insert(schema.postMention).values({ postId, mentionedUserId: u.id }).onConflictDoNothing();
      await createNotification({ userId: u.id, type: "mention", actorId: authorId, targetType: "post", targetId: postId });
    }),
  );
}

export async function softDeleteOwnPost(userId: string, postId: string): Promise<boolean> {
  const rows = await db
    .update(schema.post)
    .set({ deletedAt: sql`now()`, body: "" })
    .where(and(eq(schema.post.id, postId), eq(schema.post.authorId, userId), isNull(schema.post.deletedAt)))
    .returning({ id: schema.post.id });
  return rows.length > 0;
}

export type EditPostResult = { ok: true; editedAt: string } | { ok: false; error: "not_found" };

/**
 * Kendi gönderisini düzenler (yeniden paylaşımlar düzenlenemez). `editedAt` işaretlenir. Bahsetmeler güncellenir:
 * kaldırılanların kaydı silinir, YENİ eklenenlere bildirim gider (zaten bildirim alanlara tekrar gitmez).
 */
export async function editOwnPost(userId: string, postId: string, body: string): Promise<EditPostResult> {
  const [updated] = await db
    .update(schema.post)
    .set({ body, editedAt: sql`now()` })
    .where(and(eq(schema.post.id, postId), eq(schema.post.authorId, userId), isNull(schema.post.deletedAt), isNull(schema.post.repostOfId)))
    .returning({ editedAt: schema.post.editedAt });
  if (!updated?.editedAt) return { ok: false, error: "not_found" };

  const usernames = extractMentions(body);
  const mentioned = usernames.length
    ? await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.username, usernames))
    : [];
  const currentIds = new Set(mentioned.map((row) => row.id));
  const existing = await db.select({ id: schema.postMention.mentionedUserId }).from(schema.postMention).where(eq(schema.postMention.postId, postId));
  const existingIds = new Set(existing.map((row) => row.id));

  const removed = [...existingIds].filter((id) => !currentIds.has(id));
  if (removed.length > 0) {
    await db.delete(schema.postMention).where(and(eq(schema.postMention.postId, postId), inArray(schema.postMention.mentionedUserId, removed)));
  }
  await Promise.all(
    [...currentIds]
      .filter((id) => !existingIds.has(id))
      .map(async (id) => {
        await db.insert(schema.postMention).values({ postId, mentionedUserId: id }).onConflictDoNothing();
        await createNotification({ userId: id, type: "mention", actorId: userId, targetType: "post", targetId: postId });
      }),
  );

  return { ok: true, editedAt: updated.editedAt.toISOString() };
}

export type ToggleResult = { ok: true } | { ok: false; error: "not_found" };

async function assertPostExists(postId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.post.id })
    .from(schema.post)
    .where(and(eq(schema.post.id, postId), isNull(schema.post.deletedAt)))
    .limit(1);
  return Boolean(row);
}

export async function setLike(userId: string, postId: string, liked: boolean): Promise<ToggleResult> {
  if (!(await assertPostExists(postId))) return { ok: false, error: "not_found" };
  if (liked) {
    const inserted = await db.insert(schema.postLike).values({ postId, userId }).onConflictDoNothing().returning({ postId: schema.postLike.postId });
    if (inserted.length > 0) {
      const [row] = await db.select({ authorId: schema.post.authorId }).from(schema.post).where(eq(schema.post.id, postId)).limit(1);
      if (row) await createNotification({ userId: row.authorId, type: "like", actorId: userId, targetType: "post", targetId: postId });
    }
  } else {
    await db.delete(schema.postLike).where(and(eq(schema.postLike.postId, postId), eq(schema.postLike.userId, userId)));
  }
  return { ok: true };
}

export async function setBookmark(userId: string, postId: string, bookmarked: boolean): Promise<ToggleResult> {
  if (!(await assertPostExists(postId))) return { ok: false, error: "not_found" };
  if (bookmarked) await db.insert(schema.postBookmark).values({ postId, userId }).onConflictDoNothing();
  else await db.delete(schema.postBookmark).where(and(eq(schema.postBookmark.postId, postId), eq(schema.postBookmark.userId, userId)));
  return { ok: true };
}

export async function setRepost(author: PostAuthor, postId: string, reposted: boolean): Promise<ToggleResult> {
  if (!(await assertPostExists(postId))) return { ok: false, error: "not_found" };
  if (reposted) {
    const inserted = await db
      .insert(schema.post)
      .values({ authorId: author.id, repostOfId: postId, body: "" })
      .onConflictDoNothing()
      .returning({ id: schema.post.id });
    if (inserted.length > 0) {
      const [row] = await db.select({ authorId: schema.post.authorId }).from(schema.post).where(eq(schema.post.id, postId)).limit(1);
      if (row) await createNotification({ userId: row.authorId, type: "repost", actorId: author.id, targetType: "post", targetId: postId });
    }
  } else {
    await db.delete(schema.post).where(and(eq(schema.post.authorId, author.id), eq(schema.post.repostOfId, postId)));
  }
  return { ok: true };
}
