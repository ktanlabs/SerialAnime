export const NOTIFICATION_TYPES = [
  "follow",
  "follow_request",
  "follow_accept",
  "like",
  "reply",
  "repost",
  "mention",
  "system",
  /** Anime Streak hatırlatması: seri bugün sıfırlanmadan önce izle. */
  "streak",
  /** Yeni özel mesaj. */
  "message",
  /** Yoruma yanıt veya yorum beğenisi. */
  "comment",
  "comment_like",
  /** Liste etkileşimi (herkese açık liste paylaşımı). */
  "list",
  /** Moderasyon uyarısı/yaptırımı. */
  "moderation",
  /** Hesap güvenliği: dondurma, silme talebi, şifre değişimi. */
  "security",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationActor {
  id: string;
  username: string | null;
  image?: string | null;
}

export interface NotificationRow {
  id: string;
  type: NotificationType;
  actor: NotificationActor | null;
  /** "post" | "comment" | null — bildirim türüne göre bağlam. */
  targetType: string | null;
  targetId: string | null;
  /** Sistem, güvenlik ve moderasyon bildirimlerinde açıklama/uyarı içeriği. */
  body?: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationGroup {
  id: string;
  type: NotificationType;
  actors: NotificationActor[];
  extraActorCount: number;
  targetType: string | null;
  targetId: string | null;
  body: string | null;
  createdAt: string;
  read: boolean;
}

/**
 * Bildirimin işaret ettiği gönderinin kısa bağlamı.
 *
 * Bildirim satırı tek başına "ne oldu"yu söyler; hangi gönderi olduğunu hatırlatmak için
 * hedefin kendi gövdesi ve yanıt sayısı satıra eşlik eder. Silinmiş gönderide null olur.
 */
export interface NotificationTarget {
  id: string;
  /** Tek satıra indirilmiş gövde (boşsa saf yeniden paylaşım). */
  body: string;
  authorUsername: string | null;
  replyCount: number;
}

export interface NotificationItem extends NotificationGroup {
  target: NotificationTarget | null;
}

const AGGREGATABLE: ReadonlySet<NotificationType> = new Set(["like", "follow", "repost"]);
/** Aynı hedef için art arda gelen aynı türden bildirimler tek satıra toplanır (ör. "A ve 5 kişi beğendi"). */
const GROUP_WINDOW_MS = 24 * 3600 * 1000;
const MAX_VISIBLE_ACTORS = 3;

/**
 * Zaman sırasına göre (en yeni önce) verilen bildirimleri gruplar. Yalnızca `like`/`follow` gibi
 * yığılabilir türler, aynı hedef ve 24 saatlik pencere içinde birleşir; diğerleri (yanıt, bahsetme,
 * sistem) her zaman ayrı satır kalır çünkü içerikleri birbirinden bağımsızdır.
 */
export function groupNotifications(rows: readonly NotificationRow[]): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  const openIndexByKey = new Map<string, number>();

  for (const row of rows) {
    const key = `${row.type}:${row.targetType ?? ""}:${row.targetId ?? ""}`;
    const openIndex = AGGREGATABLE.has(row.type) ? openIndexByKey.get(key) : undefined;
    const open = openIndex !== undefined ? groups[openIndex] : undefined;

    const withinWindow =
      open &&
      Date.parse(open.createdAt) - Date.parse(row.createdAt) <= GROUP_WINDOW_MS &&
      (row.body ?? null) === open.body;

    if (open && withinWindow) {
      if (row.actor && !open.actors.some((a) => a.id === row.actor?.id)) {
        if (open.actors.length < MAX_VISIBLE_ACTORS) open.actors.push(row.actor);
        else open.extraActorCount += 1;
      }
      if (!row.readAt) open.read = false;
      continue;
    }

    const group: NotificationGroup = {
      id: row.id,
      type: row.type,
      actors: row.actor ? [row.actor] : [],
      extraActorCount: 0,
      targetType: row.targetType,
      targetId: row.targetId,
      body: row.body ?? null,
      createdAt: row.createdAt,
      read: row.readAt !== null,
    };
    groups.push(group);
    if (AGGREGATABLE.has(row.type)) openIndexByKey.set(key, groups.length - 1);
  }

  return groups;
}

/** "Ahmet", "Ahmet ve Zeynep", "Ahmet, Zeynep ve 3 kişi daha" gibi Türkçe özet. */
export function summarizeActors(group: Pick<NotificationGroup, "actors" | "extraActorCount">): string {
  const names = group.actors.map((actor) => actor.username ?? "bir kullanıcı");
  const total = names.length + group.extraActorCount;

  if (total === 0) return "";
  if (names.length === 1 && group.extraActorCount === 0) return names[0] as string;
  if (group.extraActorCount === 0) {
    return `${names.slice(0, -1).join(", ")} ve ${names[names.length - 1]}`;
  }
  return `${names.join(", ")} ve ${group.extraActorCount} kişi daha`;
}
