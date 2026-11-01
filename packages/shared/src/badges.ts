export const BADGE_RARITIES = ["common", "rare", "epic"] as const;
export type BadgeRarity = (typeof BADGE_RARITIES)[number];

export const BADGE_RARITY_LABELS: Record<BadgeRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  epic: "Efsanevi",
};

export type BadgeConditionEvent = "post_created" | "episode_watched" | "comment_created" | "list_created" | "invite_accepted";

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  /** Bu olaydan TOPLAM (günlük sınır olmadan) kaç kez gerekiyor. */
  event: BadgeConditionEvent;
  threshold: number;
  rewardXp: number;
}

/**
 * Rozet tanımları (Modül 9/10). Görevlerle aynı desen: tanım kod içinde sabit, yalnızca
 * KAZANILDI bilgisi veritabanında (`user_badges`, `badgeId` bir yabancı anahtar DEĞİL —
 * `user_quests.questId` gibi bu tanımlara serbest metinle referans verir).
 */
export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  { id: "ilk_adim", title: "İlk Adım", description: "İlk gönderini paylaştın.", rarity: "common", event: "post_created", threshold: 1, rewardXp: 10 },
  { id: "konuskan", title: "Konuşkan", description: "50 yorum yaptın.", rarity: "rare", event: "comment_created", threshold: 50, rewardXp: 80 },
  { id: "maratoncu", title: "Maratoncu", description: "100 bölüm izledin.", rarity: "rare", event: "episode_watched", threshold: 100, rewardXp: 100 },
  { id: "efsane_izleyici", title: "Efsane İzleyici", description: "1000 bölüm izledin.", rarity: "epic", event: "episode_watched", threshold: 1000, rewardXp: 500 },
  { id: "kutuphaneci", title: "Kütüphaneci", description: "10 özel liste oluşturdun.", rarity: "rare", event: "list_created", threshold: 10, rewardXp: 60 },
  { id: "davetci", title: "Davetçi", description: "Bir arkadaşını SerialAnime'ye davet ettin.", rarity: "rare", event: "invite_accepted", threshold: 1, rewardXp: 50 },
] as const;

export function getBadgeDefinition(id: string): BadgeDefinition | null {
  return BADGE_DEFINITIONS.find((badge) => badge.id === id) ?? null;
}

export function badgesForEvent(event: BadgeConditionEvent): BadgeDefinition[] {
  return BADGE_DEFINITIONS.filter((badge) => badge.event === event);
}
