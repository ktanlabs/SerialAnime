import "server-only";

import { and, count, db, desc, eq, inArray, isNull, notInArray, schema, sql } from "@serialanime/db";
import {
  groupNotifications,
  type NotificationItem,
  type NotificationRow,
  type NotificationTarget,
  type NotificationType,
} from "@serialanime/shared";
import { mutedNotificationTypes } from "@/lib/core/notification-prefs";
import { getNotificationPreferences } from "@/lib/core/settings";

/**
 * Bildirim listesi. Kullanıcı bir kategoriyi kapattıysa o türdeki bildirimler hiç döndürülmez;
 * kayıtlar silinmez, ayar yeniden açıldığında geçmiş de geri gelir.
 */
export async function listNotifications(userId: string, limit = 60) {
  const [prefs, rows] = await Promise.all([
    getNotificationPreferences(userId),
    db
      .select({
        id: schema.notification.id,
        type: schema.notification.type,
        actorId: schema.notification.actorId,
        actorUsername: schema.user.username,
        actorImage: schema.user.image,
        targetType: schema.notification.targetType,
        targetId: schema.notification.targetId,
        body: schema.notification.body,
        createdAt: schema.notification.createdAt,
        readAt: schema.notification.readAt,
      })
      .from(schema.notification)
      .leftJoin(schema.user, eq(schema.notification.actorId, schema.user.id))
      .where(eq(schema.notification.userId, userId))
      .orderBy(desc(schema.notification.createdAt))
      .limit(limit),
  ]);

  const muted = new Set<string>(mutedNotificationTypes(prefs));

  const flat: NotificationRow[] = rows
    .filter((row) => !muted.has(row.type))
    .map((row) => ({
      id: row.id,
      type: row.type as NotificationType,
      actor: row.actorId ? { id: row.actorId, username: row.actorUsername, image: row.actorImage } : null,
      targetType: row.targetType,
      targetId: row.targetId,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
    }));

  return groupNotifications(flat);
}

/**
 * Bildirimlerin işaret ettiği gönderiler: gövde, yazar ve yanıt sayısı.
 * Tek sorguda toplanır; silinmiş gönderiler haritada yer almaz, satır bağlamsız kalır.
 */
async function notificationTargets(ids: string[]): Promise<Map<string, NotificationTarget>> {
  if (ids.length === 0) return new Map();
  const [rows, replyRows] = await Promise.all([
    db
      .select({ id: schema.post.id, body: schema.post.body, username: schema.user.username })
      .from(schema.post)
      .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
      .where(and(inArray(schema.post.id, ids), isNull(schema.post.deletedAt))),
    db
      .select({ parentId: schema.post.parentId, n: count() })
      .from(schema.post)
      .where(and(inArray(schema.post.parentId, ids), isNull(schema.post.deletedAt)))
      .groupBy(schema.post.parentId),
  ]);

  const replies = new Map<string, number>();
  for (const row of replyRows) if (row.parentId) replies.set(row.parentId, row.n);

  return new Map(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        body: row.body.replace(/\s+/g, " ").trim(),
        authorUsername: row.username,
        replyCount: replies.get(row.id) ?? 0,
      },
    ]),
  );
}

/**
 * Akış ve sayfa için bildirimler: her satır, hedef gönderinin kısa bağlamıyla birlikte gelir.
 * Bağlam okunamazsa bildirim listesi yine döner (satırlar bağlamsız çizilir).
 */
export async function listNotificationItems(userId: string, limit = 60): Promise<NotificationItem[]> {
  const groups = await listNotifications(userId, limit);
  const ids = [
    ...new Set(
      groups
        .filter((group) => group.targetType === "post" && group.targetId)
        .map((group) => group.targetId as string),
    ),
  ];
  const targets = await notificationTargets(ids).catch(() => new Map<string, NotificationTarget>());
  return groups.map((group) => ({
    ...group,
    target: group.targetId ? (targets.get(group.targetId) ?? null) : null,
  }));
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const prefs = await getNotificationPreferences(userId);
  const muted = mutedNotificationTypes(prefs);

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.notification)
    .where(
      and(
        eq(schema.notification.userId, userId),
        isNull(schema.notification.readAt),
        muted.length > 0 ? notInArray(schema.notification.type, muted) : undefined,
      ),
    );
  return row?.n ?? 0;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await db
    .update(schema.notification)
    .set({ readAt: sql`now()` })
    .where(and(eq(schema.notification.userId, userId), isNull(schema.notification.readAt)));
}

/**
 * Tek bir hedefin (gönderi) bildirimlerini okundu sayar: kullanıcı bildirime tıklayıp
 * gönderiyi açtığında yalnızca o satır temizlenir, diğerleri okunmamış kalır.
 */
export async function markNotificationsReadForTarget(userId: string, targetId: string): Promise<void> {
  await db
    .update(schema.notification)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(schema.notification.userId, userId),
        eq(schema.notification.targetId, targetId),
        isNull(schema.notification.readAt),
      ),
    );
}
