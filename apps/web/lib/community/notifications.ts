import "server-only";

import { and, db, desc, eq, isNull, schema, sql } from "@serialanime/db";
import { groupNotifications, type NotificationRow, type NotificationType } from "@serialanime/shared";

export async function listNotifications(userId: string, limit = 60) {
  const rows = await db
    .select({
      id: schema.notification.id,
      type: schema.notification.type,
      actorId: schema.notification.actorId,
      actorUsername: schema.user.username,
      targetType: schema.notification.targetType,
      targetId: schema.notification.targetId,
      createdAt: schema.notification.createdAt,
      readAt: schema.notification.readAt,
    })
    .from(schema.notification)
    .leftJoin(schema.user, eq(schema.notification.actorId, schema.user.id))
    .where(eq(schema.notification.userId, userId))
    .orderBy(desc(schema.notification.createdAt))
    .limit(limit);

  const flat: NotificationRow[] = rows.map((row) => ({
    id: row.id,
    type: row.type as NotificationType,
    actor: row.actorId ? { id: row.actorId, username: row.actorUsername } : null,
    targetType: row.targetType,
    targetId: row.targetId,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt?.toISOString() ?? null,
  }));

  return groupNotifications(flat);
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.notification)
    .where(and(eq(schema.notification.userId, userId), isNull(schema.notification.readAt)));
  return row?.n ?? 0;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await db
    .update(schema.notification)
    .set({ readAt: sql`now()` })
    .where(and(eq(schema.notification.userId, userId), isNull(schema.notification.readAt)));
}
