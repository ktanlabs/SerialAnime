import "server-only";

import { and, db, desc, eq, isNull, notInArray, schema, sql } from "@serialanime/db";
import { groupNotifications, type NotificationRow, type NotificationType } from "@serialanime/shared";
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
      createdAt: row.createdAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
    }));

  return groupNotifications(flat);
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
