import "server-only";

import { and, count, db, desc, eq, inArray, isNull, lt, or, schema, sql } from "@serialanime/db";
import { extractHashtags, extractMentions } from "@serialanime/shared";
import { awardDailyCappedXp, recordQuestEvent } from "@/lib/engagement/gamification";
import { createNotification, isBlockedEitherWay } from "@/lib/community/social";

const BURST_LIMIT = 5; // 60 sn
const HOURLY_LIMIT = 60;

export interface PostAuthor {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
}

interface PostCounts {
  likeCount: number;
  replyCount: number;
  repostCount: number;
}

/** Alıntı içindeki ya da yeniden paylaşımdaki orijinal gönderi: kendi alıntısını taşımaz (tek seviye). */
export type EmbeddedPost = Omit<PostDto, "repostOf" | "quoteOf">;

import type { AnimeCard } from "@/lib/catalog/anime-card";

export interface PostDto extends PostCounts {
  id: string;
  author: PostAuthor;
  body: string;
  anime: AnimeCard | null;
  parentId: string | null;
  createdAt: string;
  editedAt: string | null;
  liked: boolean;
  bookmarked: boolean;
  reposted: boolean;
  /** Saf yeniden paylaşım (gövdesiz) ise orijinal gönderi. */
  repostOf: EmbeddedPost | null;
  /** Alıntı (gövdeli yeniden paylaşım) ise alıntılanan gönderi. */
  quoteOf: EmbeddedPost | null;
}

const authorCols = {
  id: schema.user.id,
  username: schema.user.username,
  name: schema.user.name,
  image: schema.user.image,
};

const postCols = {
  id: schema.post.id,
  body: schema.post.body,
  animeId: schema.post.animeId,
  parentId: schema.post.parentId,
  createdAt: schema.post.createdAt,
  editedAt: schema.post.editedAt,
  repostOfId: schema.post.repostOfId,
  author: authorCols,
};

type PostRow = {
  id: string;
  body: string;
  animeId: number | null;
  parentId: string | null;
  createdAt: Date;
  editedAt: Date | null;
  repostOfId: string | null;
  author: PostAuthor;
};

/**
 * Bir dizi gönderi satırını, sayaç ve izleyici-etkileşimi bilgisiyle `PostDto`'ya çevirir.
 * Orijinaller (repopaylaşım/alıntı hedefi) ayrı bir turda çözülür; N+1 sorgu yapılmaz.
 */
async function hydrate(rows: PostRow[], viewerId: string | null, resolveOriginals = true): Promise<PostDto[]> {
  if (rows.length === 0) return [];

  const originalIds = resolveOriginals ? rows.map((r) => r.repostOfId).filter((id): id is string => id !== null) : [];
  const originals = originalIds.length > 0 ? await fetchByIds(originalIds, viewerId, false) : new Map<string, EmbeddedPost>();

  const allIds = [...new Set([...rows.map((r) => r.id), ...originalIds])];
  const animeIds = [...new Set(rows.map((r) => r.animeId).filter((id): id is number => id !== null))];
  const animeMap =
    animeIds.length > 0
      ? new Map(
          (
            await db
              .select({
                id: schema.anime.id,
                slug: schema.anime.slug,
                displayTitle: schema.anime.displayTitle,
                coverUrl: schema.anime.coverUrl,
                episodes: schema.anime.episodes,
                seasonYear: schema.anime.seasonYear,
              })
              .from(schema.anime)
              .where(inArray(schema.anime.id, animeIds))
          ).map((row) => [
            row.id,
            {
              id: row.id,
              slug: row.slug,
              title: row.displayTitle,
              coverUrl: row.coverUrl,
              episodes: row.episodes,
              seasonYear: row.seasonYear,
            } satisfies AnimeCard,
          ]),
        )
      : new Map<number, AnimeCard>();
  const [counts, likedSet, bookmarkedSet, repostedSet] = await Promise.all([
    countsFor(allIds),
    viewerId ? likedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
    viewerId ? bookmarkedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
    viewerId ? repostedBy(viewerId, allIds) : Promise.resolve(new Set<string>()),
  ]);

  return rows.map((row) => {
    const c = counts.get(row.id) ?? { likeCount: 0, replyCount: 0, repostCount: 0 };
    const original = row.repostOfId ? (originals.get(row.repostOfId) ?? null) : null;
    const isQuote = original !== null && row.body.trim().length > 0;
    return {
      id: row.id,
      author: row.author,
      body: row.body,
      anime: row.animeId ? (animeMap.get(row.animeId) ?? null) : null,
      parentId: row.parentId,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      ...c,
      liked: likedSet.has(row.id),
      bookmarked: bookmarkedSet.has(row.id),
      reposted: repostedSet.has(row.id),
      repostOf: isQuote ? null : original,
      quoteOf: isQuote ? original : null,
    };
  });
}

async function countsFor(ids: string[]): Promise<Map<string, PostCounts>> {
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
      .where(and(inArray(schema.post.repostOfId, ids), isNull(schema.post.deletedAt), eq(schema.post.body, "")))
      .groupBy(schema.post.repostOfId),
  ]);

  const map = new Map<string, PostCounts>();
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
    .where(
      and(
        eq(schema.post.authorId, userId),
        isNull(schema.post.deletedAt),
        eq(schema.post.body, ""),
        inArray(schema.post.repostOfId, originalIds),
      ),
    );
  return new Set(rows.flatMap((r) => (r.repostOfId ? [r.repostOfId] : [])));
}

async function fetchByIds(ids: string[], viewerId: string | null, resolveOriginals = true): Promise<Map<string, PostDto>> {
  const rows = await db
    .select(postCols)
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(inArray(schema.post.id, ids), isNull(schema.post.deletedAt)));

  const dtos = await hydrate(rows, viewerId, resolveOriginals);
  return new Map(dtos.map((dto) => [dto.id, dto]));
}

/** Tek bir gönderiyi (silinmemişse) izleyiciye özel etkileşim bilgisiyle getirir. Thread sayfası için. */
export async function getPostById(postId: string, viewerId: string | null): Promise<PostDto | null> {
  const map = await fetchByIds([postId], viewerId);
  return map.get(postId) ?? null;
}

/** İzleyicinin göremediği (engellenen) yazarları eler. Misafir izleyicide engel filtresi yoktur. */
function blockFilter(viewerId: string | null) {
  if (!viewerId) return undefined;
  const blockedIds = db
    .select({ id: sql`case when ${schema.block.blockerId} = ${viewerId} then ${schema.block.blockedId} else ${schema.block.blockerId} end` })
    .from(schema.block)
    .where(or(eq(schema.block.blockerId, viewerId), eq(schema.block.blockedId, viewerId)));
  return sql`${schema.post.authorId} not in ${blockedIds}`;
}

export interface TimelinePage {
  posts: PostDto[];
  /**
   * Sonraki sayfa için imleç: "latest" akışında en eski gönderinin zamanı (ISO), sıralı
   * akışlarda sayfa başlangıcı (offset). Yoksa akış bitti.
   */
  nextCursor: string | null;
}

/**
 * Topluluk akışı sekmeleri.
 * - `for-you`: takip edilen yazarlar önce, sonra etkileşim; girişsizde `trending` gibi davranır.
 * - `latest`: tek ve kronolojik akış.
 * - `trending`: son iki haftanın en çok etkileşim alan gönderileri.
 */
export type TimelineSort = "for-you" | "latest" | "trending";

const TIMELINE_SORTS: readonly TimelineSort[] = ["for-you", "latest", "trending"];

export function isTimelineSort(value: unknown): value is TimelineSort {
  return typeof value === "string" && (TIMELINE_SORTS as readonly string[]).includes(value);
}

/** Sıralı akışın baktığı pencere ve tek seferde taradığı üst sınır. */
const RANKED_WINDOW_DAYS = 14;
const RANKED_SCAN_LIMIT = 200;

interface TimelineOptions {
  viewerId: string | null;
  /** Bu tarihten daha eski gönderiler gelir (ISO). Yalnızca `latest` akışında kullanılır. */
  before?: string | null;
  limit?: number;
  authorId?: string;
  /** Gövdede geçen "#etiket" süzgeci. */
  hashtag?: string;
  sort?: TimelineSort;
  /** Sıralı akışlarda atlanacak kayıt sayısı. */
  offset?: number;
}

/**
 * Tek ve herkese açık akış: kök gönderiler (yanıtlar hariç), yeniden paylaşımlar ve alıntılar dahil.
 * Takip filtresi bilinçli olarak yok — topluluk akışı tek bir "gündem" olarak okunur.
 */
/**
 * Etkileşim puanı: yanıt beğeniden, yeniden paylaşım da beğeniden değerlidir. Puan tek yerde
 * tanımlı ki "trend" ve "sana göre" aynı ölçüyü kullansın.
 */
function engagementScore(post: PostDto): number {
  return post.likeCount * 2 + post.replyCount * 3 + post.repostCount * 2;
}

/**
 * Pencereli sıralı akış. Aday kümesi son iki haftanın kök gönderileriyle sınırlıdır; sıralama
 * bellekte yapılır çünkü sayaçlar ayrı tablolarda tutuluyor ve tek sorguda sıralamak için
 * korelasyonlu alt sorgular gerekirdi. Sayfalama offset iledir.
 */
async function listRankedTimeline({
  viewerId,
  sort,
  offset,
  limit,
  authorId,
  hashtag,
}: Required<Pick<TimelineOptions, "viewerId" | "sort" | "offset" | "limit">> &
  Pick<TimelineOptions, "authorId" | "hashtag">): Promise<TimelinePage> {
  const conditions = [
    isNull(schema.post.deletedAt),
    isNull(schema.post.parentId),
    sql`${schema.post.createdAt} > now() - interval '${sql.raw(String(RANKED_WINDOW_DAYS))} days'`,
  ];
  if (authorId) conditions.push(eq(schema.post.authorId, authorId));
  if (hashtag) conditions.push(sql`${schema.post.body} ilike ${`%#${hashtag}%`}`);
  const block = blockFilter(viewerId);
  if (block) conditions.push(block);

  const rows = await db
    .select(postCols)
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(...conditions))
    .orderBy(desc(schema.post.createdAt))
    .limit(RANKED_SCAN_LIMIT);

  const posts = await hydrate(rows, viewerId);
  const followed =
    sort === "for-you" && viewerId
      ? new Set(
          (
            await db
              .select({ id: schema.follow.followingId })
              .from(schema.follow)
              .where(eq(schema.follow.followerId, viewerId))
          ).map((row) => row.id),
        )
      : new Set<string>();

  const ranked = [...posts].sort((a, b) => {
    if (sort === "for-you") {
      const aFollows = followed.has(a.author.id) ? 1 : 0;
      const bFollows = followed.has(b.author.id) ? 1 : 0;
      if (aFollows !== bFollows) return bFollows - aFollows;
    }
    const byScore = engagementScore(b) - engagementScore(a);
    if (byScore !== 0) return byScore;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  const page = ranked.slice(offset, offset + limit);
  return {
    posts: page,
    nextCursor: offset + limit < ranked.length ? String(offset + limit) : null,
  };
}

export async function listTimeline({
  viewerId,
  before,
  limit = 20,
  authorId,
  hashtag,
  sort = "latest",
  offset = 0,
}: TimelineOptions): Promise<TimelinePage> {
  if (sort !== "latest") {
    return listRankedTimeline({ viewerId, sort, offset, limit, authorId, hashtag });
  }

  const conditions = [isNull(schema.post.deletedAt), isNull(schema.post.parentId)];
  if (authorId) conditions.push(eq(schema.post.authorId, authorId));
  if (hashtag) conditions.push(sql`${schema.post.body} ilike ${`%#${hashtag}%`}`);
  if (before) conditions.push(lt(schema.post.createdAt, new Date(before)));
  const block = blockFilter(viewerId);
  if (block) conditions.push(block);

  const rows = await db
    .select(postCols)
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(...conditions))
    .orderBy(desc(schema.post.createdAt))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const posts = await hydrate(page, viewerId);
  return {
    posts,
    nextCursor: rows.length > limit && page.length > 0 ? page[page.length - 1]!.createdAt.toISOString() : null,
  };
}

/** Bir kullanıcının kök gönderileri, profil sayfası için. Görünürlük kararı çağıran taraftadır. */
export async function listUserPosts(authorId: string, viewerId: string | null, limit = 60): Promise<PostDto[]> {
  return (await listTimeline({ viewerId, authorId, limit })).posts;
}

/** İzleyicinin kaydettiği gönderiler, en son kaydedilen önce. */
export async function listBookmarkedPosts(viewerId: string, limit = 60): Promise<PostDto[]> {
  const rows = await db
    .select(postCols)
    .from(schema.postBookmark)
    .innerJoin(schema.post, eq(schema.postBookmark.postId, schema.post.id))
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(eq(schema.postBookmark.userId, viewerId), isNull(schema.post.deletedAt)))
    .orderBy(desc(schema.postBookmark.createdAt))
    .limit(limit);
  return hydrate(rows, viewerId);
}

export async function listReplies(parentId: string, viewerId: string | null, limit = 100): Promise<PostDto[]> {
  const block = blockFilter(viewerId);
  const rows = await db
    .select(postCols)
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(and(eq(schema.post.parentId, parentId), isNull(schema.post.deletedAt), block))
    .orderBy(schema.post.createdAt)
    .limit(limit);
  return hydrate(rows, viewerId);
}

/** Ana gönderinin üstündeki zincir (yanıtlanan gönderiler), en eskiden yeniye. */
export async function listAncestors(postId: string, viewerId: string | null, depth = 6): Promise<PostDto[]> {
  const chain: PostDto[] = [];
  let currentId: string | null = postId;
  for (let i = 0; i < depth; i += 1) {
    const [row] = currentId
      ? await db
          .select({ parentId: schema.post.parentId })
          .from(schema.post)
          .where(and(eq(schema.post.id, currentId), isNull(schema.post.deletedAt)))
          .limit(1)
      : [];
    if (!row?.parentId) break;
    const parent = await getPostById(row.parentId, viewerId);
    if (!parent) break;
    chain.unshift(parent);
    currentId = parent.id;
  }
  return chain;
}

export interface Trend {
  tag: string;
  count: number;
}

/**
 * Etiket adını akış süzgecine çevirir: sorguya joker karakter sızmasın diye yalnızca
 * `extractHashtags` ile aynı karakter kümesi kalır.
 */
export function normalizeHashtag(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_ığüşöçi]/g, "").slice(0, 30);
}

export interface HashtagStats {
  /** Etiketi taşıyan kök gönderi sayısı. */
  postCount: number;
  /** Aynı gönderilerde birlikte geçen etiketler; en sık geçenler önce. */
  related: Trend[];
}

/**
 * Etiket sayfasının künyesi: kaç gönderide geçtiği ve birlikte kullanılan etiketler.
 * İlgili etiketler son 200 gönderiden türetilir — sayfanın kendi listesiyle aynı kaynaktan.
 */
export async function getHashtagStats(hashtag: string, relatedLimit = 6): Promise<HashtagStats> {
  const tag = normalizeHashtag(hashtag);
  if (!tag) return { postCount: 0, related: [] };
  const pattern = `%#${tag}%`;

  const [totalRows, rows] = await Promise.all([
    db
      .select({ n: count() })
      .from(schema.post)
      .where(
        and(
          isNull(schema.post.deletedAt),
          isNull(schema.post.parentId),
          sql`${schema.post.body} ilike ${pattern}`,
        ),
      ),
    db
      .select({ body: schema.post.body })
      .from(schema.post)
      .where(
        and(
          isNull(schema.post.deletedAt),
          isNull(schema.post.parentId),
          sql`${schema.post.body} ilike ${pattern}`,
        ),
      )
      .orderBy(desc(schema.post.createdAt))
      .limit(200),
  ]);

  const tally = new Map<string, number>();
  for (const row of rows) {
    for (const other of extractHashtags(row.body)) {
      if (other === tag) continue;
      tally.set(other, (tally.get(other) ?? 0) + 1);
    }
  }

  return {
    postCount: totalRows[0]?.n ?? 0,
    related: [...tally.entries()]
      .map(([relatedTag, n]) => ({ tag: relatedTag, count: n }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "tr"))
      .slice(0, relatedLimit),
  };
}

/** Son 3 günün gönderilerinden çıkarılan etiketler; en sık geçenler önce. */
export async function listTrends(limit = 6): Promise<Trend[]> {
  const rows = await db
    .select({ body: schema.post.body })
    .from(schema.post)
    .where(and(isNull(schema.post.deletedAt), sql`${schema.post.createdAt} > now() - interval '3 days'`))
    .orderBy(desc(schema.post.createdAt))
    .limit(200);

  const tally = new Map<string, number>();
  for (const row of rows) {
    for (const tag of extractHashtags(row.body)) tally.set(tag, (tally.get(tag) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export type CreatePostResult =
  | { ok: true; post: PostDto }
  | { ok: false; error: "rate_limited" | "parent_not_found" | "blocked" };

export async function createPost(params: {
  author: PostAuthor;
  body: string;
  parentId: string | null;
  /** Dolu ise gönderi bir alıntıdır: `body` yorum, hedef orijinal gönderidir. */
  quoteOfId?: string | null;
  animeId?: number | null;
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

  const quoteOfId = params.quoteOfId ?? null;
  if (quoteOfId) {
    const [quoted] = await db
      .select({ authorId: schema.post.authorId, deletedAt: schema.post.deletedAt })
      .from(schema.post)
      .where(eq(schema.post.id, quoteOfId))
      .limit(1);
    if (!quoted || quoted.deletedAt) return { ok: false, error: "parent_not_found" };
    if (await isBlockedEitherWay(params.author.id, quoted.authorId)) return { ok: false, error: "blocked" };
  }

  // Aynı gönderi için kullanıcı başına tek kayıt tutulur (şema kısıtı): alıntı, varsa eski repost'u alıntıya çevirir.
  const inserted = quoteOfId
    ? await db
        .insert(schema.post)
        .values({ authorId: params.author.id, parentId: null, repostOfId: quoteOfId, body: params.body, animeId: params.animeId ?? null })
        .onConflictDoUpdate({
          target: [schema.post.authorId, schema.post.repostOfId],
          set: { body: params.body, editedAt: sql`now()`, deletedAt: null },
        })
        .returning({ id: schema.post.id })
    : await db
        .insert(schema.post)
        .values({ authorId: params.author.id, parentId: params.parentId, body: params.body, animeId: params.animeId ?? null })
        .returning({ id: schema.post.id });

  const createdId = inserted[0]?.id;
  if (!createdId) throw new Error("Gönderi kaydedilemedi.");

  await Promise.all([
    parentAuthorId
      ? createNotification({ userId: parentAuthorId, type: "reply", actorId: params.author.id, targetType: "post", targetId: createdId })
      : Promise.resolve(),
    quoteOfId
      ? db
          .select({ authorId: schema.post.authorId })
          .from(schema.post)
          .where(eq(schema.post.id, quoteOfId))
          .limit(1)
          .then(([row]) => (row ? createNotification({ userId: row.authorId, type: "repost", actorId: params.author.id, targetType: "post", targetId: quoteOfId }) : undefined))
      : Promise.resolve(),
    notifyMentions(createdId, params.author.id, params.body),
    awardDailyCappedXp(params.author.id, "post_created", 5, 3, createdId),
    recordQuestEvent(params.author.id, "post_created", `post_created:${createdId}`),
  ]);

  const post = await getPostById(createdId, params.author.id);
  if (!post) throw new Error("Gönderi kaydedilemedi.");
  return { ok: true, post };
}

async function notifyMentions(postId: string, authorId: string, body: string): Promise<void> {
  const usernames = extractMentions(body);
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
 * Kendi gönderisini düzenler (saf yeniden paylaşımlar düzenlenemez; alıntının yorumu düzenlenebilir).
 * Bahsetmeler güncellenir: kaldırılanların kaydı silinir, YENİ eklenenlere bildirim gider.
 */
export async function editOwnPost(userId: string, postId: string, body: string): Promise<EditPostResult> {
  const [updated] = await db
    .update(schema.post)
    .set({ body, editedAt: sql`now()` })
    .where(
      and(
        eq(schema.post.id, postId),
        eq(schema.post.authorId, userId),
        isNull(schema.post.deletedAt),
        or(isNull(schema.post.repostOfId), sql`${schema.post.body} <> ''`),
      ),
    )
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

/** Saf yeniden paylaşım (gövdesiz). Alıntılar bu düğmeyle silinmez; onlar ayrı gönderilerdir. */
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
    await db
      .delete(schema.post)
      .where(and(eq(schema.post.authorId, author.id), eq(schema.post.repostOfId, postId), eq(schema.post.body, "")));
  }
  return { ok: true };
}
