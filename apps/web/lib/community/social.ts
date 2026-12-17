import "server-only";

import { and, count, db, desc, eq, inArray, or, schema, sql } from "@serialanime/db";
import { recordQuestEvent } from "@/lib/engagement/gamification";
import {
  canViewProfilePosts,
  planFollowAction,
  type FollowActionError,
  type FollowEdgeState,
  type FollowState,
  type NotificationType,
  type ProfilePrivacy,
  type ViewerRelation,
} from "@serialanime/shared";

export interface PublicProfile {
  id: string;
  username: string;
  image: string | null;
  bio: string | null;
  isPrivate: boolean;
  showOnlineStatus: boolean;
  wrappedPublic: boolean;
  followerCount: number;
  followingCount: number;
  createdAt: Date;
  frozenAt: Date | null;
  deletedAt: Date | null;
  /** Silme talebi verilmiş mi? Bekleme süresince profil "silinme sürecinde" görünür. */
  deletionRequestedAt: Date | null;
}

/**
 * Gizli hesap içeriği yalnızca karşılıklı takip (ya da takip) varsa görünür.
 * Yorum, inceleme ve mesaj gibi sunucu tarafı okumalarda kullanılır.
 */
export async function canViewAuthorContent(
  viewerId: string | null,
  authorId: string,
  authorIsPrivate: boolean,
): Promise<boolean> {
  if (!authorIsPrivate) return true;
  if (!viewerId) return false;
  if (viewerId === authorId) return true;
  const [row] = await db
    .select({ x: sql`1` })
    .from(schema.follow)
    .where(
      or(
        and(eq(schema.follow.followerId, viewerId), eq(schema.follow.followingId, authorId)),
        and(eq(schema.follow.followerId, authorId), eq(schema.follow.followingId, viewerId)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function findProfileByUsername(username: string): Promise<PublicProfile | null> {
  const [row] = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      image: schema.user.image,
      bio: schema.user.bio,
      isPrivate: schema.user.isPrivate,
      showOnlineStatus: schema.user.showOnlineStatus,
      wrappedPublic: schema.user.wrappedPublic,
      createdAt: schema.user.createdAt,
      frozenAt: schema.user.frozenAt,
      deletedAt: schema.user.deletedAt,
      deletionRequestedAt: schema.user.deletionRequestedAt,
    })
    .from(schema.user)
    .where(eq(schema.user.username, username.toLowerCase()))
    .limit(1);
  if (!row || !row.username) return null;

  const [followers] = await db.select({ n: count() }).from(schema.follow).where(eq(schema.follow.followingId, row.id));
  const [following] = await db.select({ n: count() }).from(schema.follow).where(eq(schema.follow.followerId, row.id));

  return {
    id: row.id,
    username: row.username,
    image: row.image,
    bio: row.bio,
    isPrivate: row.isPrivate,
    showOnlineStatus: row.showOnlineStatus,
    wrappedPublic: row.wrappedPublic,
    followerCount: followers?.n ?? 0,
    followingCount: following?.n ?? 0,
    createdAt: row.createdAt,
    frozenAt: row.frozenAt,
    deletedAt: row.deletedAt,
    deletionRequestedAt: row.deletionRequestedAt,
  };
}

/** İzleyici ile hedef arasındaki ilişkiyi TAZE olarak veritabanından okur (oturum çerezine güvenilmez). */
export async function getViewerRelation(viewerId: string | null, targetId: string): Promise<ViewerRelation> {
  if (viewerId === null || viewerId === targetId) {
    return { viewerId, targetId, edge: "none", blockedByTarget: false, blockedTarget: false };
  }

  const [[followRow], [requestRow], [blockedByTarget], [blockedTarget]] = await Promise.all([
    db
      .select({ x: sql`1` })
      .from(schema.follow)
      .where(and(eq(schema.follow.followerId, viewerId), eq(schema.follow.followingId, targetId)))
      .limit(1),
    db
      .select({ x: sql`1` })
      .from(schema.followRequest)
      .where(and(eq(schema.followRequest.requesterId, viewerId), eq(schema.followRequest.targetId, targetId)))
      .limit(1),
    db
      .select({ x: sql`1` })
      .from(schema.block)
      .where(and(eq(schema.block.blockerId, targetId), eq(schema.block.blockedId, viewerId)))
      .limit(1),
    db
      .select({ x: sql`1` })
      .from(schema.block)
      .where(and(eq(schema.block.blockerId, viewerId), eq(schema.block.blockedId, targetId)))
      .limit(1),
  ]);

  const edge: FollowEdgeState = followRow ? "following" : requestRow ? "requested" : "none";
  return { viewerId, targetId, edge, blockedByTarget: Boolean(blockedByTarget), blockedTarget: Boolean(blockedTarget) };
}

export type FollowResult = { ok: true; state: "following" | "requested" } | { ok: false; error: FollowActionError };

/** Takip et / istek gönder. Karar `planFollowAction`'da (tek kaynak); burada yalnızca uygulanır. */
export async function followUser(viewerId: string, target: PublicProfile): Promise<FollowResult> {
  const privacy: ProfilePrivacy = { userId: target.id, isPrivate: target.isPrivate };
  const relation = await getViewerRelation(viewerId, target.id);
  const plan = planFollowAction(privacy, relation);
  if (!plan.ok) return plan;

  if (plan.value.action === "follow") {
    await db.insert(schema.follow).values({ followerId: viewerId, followingId: target.id }).onConflictDoNothing();
    await Promise.all([
      createNotification({ userId: target.id, type: "follow", actorId: viewerId }),
      recordQuestEvent(viewerId, "follow_created", `follow_created:${viewerId}:${target.id}`),
    ]);
    return { ok: true, state: "following" };
  }

  await db
    .insert(schema.followRequest)
    .values({ requesterId: viewerId, targetId: target.id })
    .onConflictDoNothing();
  await createNotification({ userId: target.id, type: "follow_request", actorId: viewerId });
  return { ok: true, state: "requested" };
}

export async function unfollowUser(viewerId: string, targetId: string): Promise<void> {
  await db
    .delete(schema.follow)
    .where(and(eq(schema.follow.followerId, viewerId), eq(schema.follow.followingId, targetId)));
  await db
    .delete(schema.followRequest)
    .where(and(eq(schema.followRequest.requesterId, viewerId), eq(schema.followRequest.targetId, targetId)));
}

/** Gizli hesap sahibinin bekleyen istekleri onaylaması/reddetmesi. Yalnızca hedef kullanıcı çağırabilir. */
export async function respondToFollowRequest(targetId: string, requesterId: string, accept: boolean): Promise<boolean> {
  const removed = await db
    .delete(schema.followRequest)
    .where(and(eq(schema.followRequest.requesterId, requesterId), eq(schema.followRequest.targetId, targetId)))
    .returning({ requesterId: schema.followRequest.requesterId });
  if (removed.length === 0) return false;

  if (accept) {
    await db.insert(schema.follow).values({ followerId: requesterId, followingId: targetId }).onConflictDoNothing();
    await Promise.all([
      createNotification({ userId: requesterId, type: "follow_accept", actorId: targetId }),
      recordQuestEvent(requesterId, "follow_created", `follow_created:${requesterId}:${targetId}`),
    ]);
  }
  return true;
}

export interface PendingFollowRequest {
  requesterId: string;
  username: string | null;
  createdAt: string;
}

export async function listPendingFollowRequests(targetId: string): Promise<PendingFollowRequest[]> {
  const rows = await db
    .select({ requesterId: schema.followRequest.requesterId, username: schema.user.username, createdAt: schema.followRequest.createdAt })
    .from(schema.followRequest)
    .innerJoin(schema.user, eq(schema.followRequest.requesterId, schema.user.id))
    .where(eq(schema.followRequest.targetId, targetId))
    .orderBy(desc(schema.followRequest.createdAt))
    .limit(100);
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export type FollowDirection = "followers" | "following";

export interface FollowConnection {
  id: string;
  username: string;
  name: string;
  image: string | null;
  bio: string | null;
  isPrivate: boolean;
  /** İzleyicinin bu kişiyle ilişkisi; satırdaki takip düğmesi bununla başlar. */
  followState: FollowState;
}

/**
 * Bir profilin takipçileri veya takip ettikleri — en yeni ilişki önce.
 * Gizlilik kararı çağıran sayfada verilir (gizli hesabın listesi yalnızca sahibine
 * ve onaylı takipçilerine açılır); burada yalnızca veri okunur.
 */
export async function listFollowConnections(
  profileId: string,
  direction: FollowDirection,
  viewerId: string | null,
  limit = 100,
): Promise<FollowConnection[]> {
  const isFollowers = direction === "followers";
  const rows = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      name: schema.user.name,
      image: schema.user.image,
      bio: schema.user.bio,
      isPrivate: schema.user.isPrivate,
    })
    .from(schema.follow)
    .innerJoin(
      schema.user,
      isFollowers
        ? eq(schema.follow.followerId, schema.user.id)
        : eq(schema.follow.followingId, schema.user.id),
    )
    .where(
      isFollowers ? eq(schema.follow.followingId, profileId) : eq(schema.follow.followerId, profileId),
    )
    .orderBy(desc(schema.follow.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);
  const following = new Set<string>();
  const requested = new Set<string>();
  if (viewerId) {
    const [followRows, requestRows] = await Promise.all([
      db
        .select({ id: schema.follow.followingId })
        .from(schema.follow)
        .where(and(eq(schema.follow.followerId, viewerId), inArray(schema.follow.followingId, ids))),
      db
        .select({ id: schema.followRequest.targetId })
        .from(schema.followRequest)
        .where(and(eq(schema.followRequest.requesterId, viewerId), inArray(schema.followRequest.targetId, ids))),
    ]);
    for (const row of followRows) following.add(row.id);
    for (const row of requestRows) requested.add(row.id);
  }

  return rows.flatMap((row) => {
    if (!row.username) return [];
    const followState: FollowState =
      viewerId === row.id
        ? "self"
        : following.has(row.id)
          ? "following"
          : requested.has(row.id)
            ? "requested"
            : "not_following";
    return [
      {
        id: row.id,
        username: row.username,
        name: row.name,
        image: row.image,
        bio: row.bio,
        isPrivate: row.isPrivate,
        followState,
      },
    ];
  });
}

export { canViewProfilePosts };

export async function isBlockedEitherWay(a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ x: sql`1` })
    .from(schema.block)
    .where(
      or(
        and(eq(schema.block.blockerId, a), eq(schema.block.blockedId, b)),
        and(eq(schema.block.blockerId, b), eq(schema.block.blockedId, a)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function setBlock(blockerId: string, blockedId: string, blocked: boolean): Promise<void> {
  if (blocked) {
    await db.insert(schema.block).values({ blockerId, blockedId }).onConflictDoNothing();
    // Engelleme, mevcut takip ilişkisini her iki yönde de temizler.
    await db
      .delete(schema.follow)
      .where(or(and(eq(schema.follow.followerId, blockerId), eq(schema.follow.followingId, blockedId)), and(eq(schema.follow.followerId, blockedId), eq(schema.follow.followingId, blockerId))));
    await db
      .delete(schema.followRequest)
      .where(
        or(
          and(eq(schema.followRequest.requesterId, blockerId), eq(schema.followRequest.targetId, blockedId)),
          and(eq(schema.followRequest.requesterId, blockedId), eq(schema.followRequest.targetId, blockerId)),
        ),
      );
  } else {
    await db.delete(schema.block).where(and(eq(schema.block.blockerId, blockerId), eq(schema.block.blockedId, blockedId)));
  }
}

interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  actorId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  body?: string | null;
  /** Aynı bildirimin kısa süre içinde tekrar üretilmesini engeller (varsayılan 5 dk; 0 = kapalı). */
  dedupeWindowMs?: number;
}

/** Kendine bildirim üretmez (kendi gönderini beğenmek bildirim doğurmaz). */
export async function createNotification(input: CreateNotificationInput): Promise<void> {
  if (input.actorId && input.actorId === input.userId) return;
  const windowMs = input.dedupeWindowMs ?? 5 * 60_000;
  if (windowMs > 0) {
    const [existing] = await db
      .select({ id: schema.notification.id })
      .from(schema.notification)
      .where(
        and(
          eq(schema.notification.userId, input.userId),
          eq(schema.notification.type, input.type),
          input.actorId ? eq(schema.notification.actorId, input.actorId) : sql`${schema.notification.actorId} is null`,
          input.targetType ? eq(schema.notification.targetType, input.targetType) : sql`${schema.notification.targetType} is null`,
          input.targetId ? eq(schema.notification.targetId, input.targetId) : sql`${schema.notification.targetId} is null`,
          sql`${schema.notification.createdAt} > now() - (${windowMs} * interval '1 millisecond')`,
        ),
      )
      .limit(1)
      .catch(() => []);
    if (existing) return;
  }
  await db.insert(schema.notification).values({
    userId: input.userId,
    type: input.type,
    actorId: input.actorId ?? null,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    body: input.body ?? null,
  });
}
