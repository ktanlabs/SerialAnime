import "server-only";

import { db, eq, schema } from "@serialanime/db";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationPreferences,
} from "@/lib/core/notification-prefs";

export interface AccountSettings extends NotificationPreferences {
  wrappedPublic: boolean;
}

/** Ayarlar sayfasının ihtiyaç duyduğu, oturumun kendisinde taşınmayan alanlar. */
export async function getAccountSettings(userId: string): Promise<AccountSettings> {
  const [row] = await db
    .select({
      wrappedPublic: schema.user.wrappedPublic,
      follows: schema.user.notifyFollows,
      likes: schema.user.notifyLikes,
      replies: schema.user.notifyReplies,
      reposts: schema.user.notifyReposts,
      mentions: schema.user.notifyMentions,
      system: schema.user.notifySystem,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);

  return row ?? { ...DEFAULT_NOTIFICATION_PREFERENCES, wrappedPublic: false };
}

/** Yalnızca bildirim tercihleri (bildirim listesi ve okunmamış sayısı için). */
export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const [row] = await db
    .select({
      follows: schema.user.notifyFollows,
      likes: schema.user.notifyLikes,
      replies: schema.user.notifyReplies,
      reposts: schema.user.notifyReposts,
      mentions: schema.user.notifyMentions,
      system: schema.user.notifySystem,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);

  return row ?? { ...DEFAULT_NOTIFICATION_PREFERENCES };
}

type PreferencesPatch = {
  notifyFollows?: boolean;
  notifyLikes?: boolean;
  notifyReplies?: boolean;
  notifyReposts?: boolean;
  notifyMentions?: boolean;
  notifySystem?: boolean;
};

const COLUMN_KEYS: Record<NotificationCategory, keyof PreferencesPatch> = {
  follows: "notifyFollows",
  likes: "notifyLikes",
  replies: "notifyReplies",
  reposts: "notifyReposts",
  mentions: "notifyMentions",
  system: "notifySystem",
};

/** Gövdede bulunan kategorileri günceller; eksik olanlara dokunmaz. */
export async function setNotificationPreferences(
  userId: string,
  changes: Partial<Record<NotificationCategory, boolean>>,
): Promise<void> {
  const patch: PreferencesPatch = {};
  for (const category of NOTIFICATION_CATEGORIES) {
    const value = changes[category];
    if (typeof value === "boolean") patch[COLUMN_KEYS[category]] = value;
  }
  if (Object.keys(patch).length === 0) return;

  await db.update(schema.user).set(patch).where(eq(schema.user.id, userId));
}
