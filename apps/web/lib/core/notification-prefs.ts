import type { NotificationType } from "@serialanime/shared";

/**
 * Bildirim tercihleri (kategori bazlı).
 * Sekiz bildirim türü altı kategoriye indirgenir; kullanıcı kategoriyi kapatınca o kategorideki
 * bildirimler ne listede ne de okunmamış sayısında görünür (kayıtlar silinmez, açınca geri gelir).
 */

export const NOTIFICATION_CATEGORIES = ["follows", "likes", "replies", "reposts", "mentions", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_CATEGORY_TYPES: Record<NotificationCategory, readonly NotificationType[]> = {
  follows: ["follow", "follow_request", "follow_accept"],
  likes: ["like"],
  replies: ["reply"],
  reposts: ["repost"],
  mentions: ["mention"],
  system: ["system", "streak"],
};

export type NotificationPreferences = Record<NotificationCategory, boolean>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  follows: true,
  likes: true,
  replies: true,
  reposts: true,
  mentions: true,
  system: true,
};

export const NOTIFICATION_CATEGORY_META: Record<NotificationCategory, { title: string; description: string }> = {
  follows: { title: "Takip", description: "Takip istekleri, yeni takipçiler ve onaylar." },
  likes: { title: "Beğeniler", description: "Gönderilerinin beğenilmesi." },
  replies: { title: "Yanıtlar", description: "Gönderilerine gelen yanıtlar." },
  reposts: { title: "Yeniden paylaşımlar", description: "Gönderilerinin yeniden paylaşılması." },
  mentions: { title: "Bahsetmeler", description: "Bir gönderide @kullanıcı adınla anılman." },
  system: { title: "Sistem", description: "Duyurular, hesap ve moderasyon bildirimleri." },
};

/** Kullanıcının kapattığı kategorilerdeki tüm bildirim türleri. */
export function mutedNotificationTypes(prefs: NotificationPreferences): NotificationType[] {
  return NOTIFICATION_CATEGORIES.filter((category) => !prefs[category]).flatMap((category) => [
    ...NOTIFICATION_CATEGORY_TYPES[category],
  ]);
}
