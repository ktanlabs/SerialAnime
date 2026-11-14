export const BADGE_RARITIES = ["common", "rare", "epic", "legendary"] as const;
export type BadgeRarity = (typeof BADGE_RARITIES)[number];

export const BADGE_RARITY_LABELS: Record<BadgeRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  epic: "Efsanevi",
  legendary: "Mitik",
};

export type BadgeSymbol =
  | "spark"
  | "heart"
  | "quill"
  | "star"
  | "moon"
  | "book"
  | "wave"
  | "bolt"
  | "flame"
  | "crown"
  | "sakura"
  | "eye"
  | "compass"
  | "ribbon";

export type BadgeConditionEvent =
  | "post_created"
  | "episode_watched"
  | "comment_created"
  | "list_created"
  | "invite_accepted"
  | "follow_created"
  | "rating_given";

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  /** Bu olaydan TOPLAM (günlük sınır olmadan) kaç kez gerekiyor. */
  event: BadgeConditionEvent;
  threshold: number;
  rewardXp: number;
  /** Rozet madalyonunun merkezindeki özgün amblem. */
  symbol: BadgeSymbol;
}

/**
 * Rozet tanımları (Modül 9/10). Görevlerle aynı desen: tanım kod içinde sabit, yalnızca
 * KAZANILDI bilgisi veritabanında (`user_badges`, `badgeId` bir yabancı anahtar DEĞİL —
 * `user_quests.questId` gibi bu tanımlara serbest metinle referans verir).
 */
export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  { id: "ilk_adim", title: "İlk Adım", description: "İlk gönderini paylaştın.", rarity: "common", event: "post_created", threshold: 1, rewardXp: 10, symbol: "spark" },
  { id: "ilk_kivilcim", title: "İlk Kıvılcım", description: "İlk yorumunu yazdın.", rarity: "common", event: "comment_created", threshold: 1, rewardXp: 10, symbol: "quill" },
  { id: "ilk_puan", title: "İlk Puan", description: "İlk animeye puan verdin.", rarity: "common", event: "rating_given", threshold: 1, rewardXp: 10, symbol: "star" },
  { id: "sosyal_kelebek", title: "Sosyal Kelebek", description: "İlk kişiyi takip ettin.", rarity: "common", event: "follow_created", threshold: 1, rewardXp: 10, symbol: "heart" },
  { id: "gece_kusu", title: "Gece Kuşu", description: "25 bölüm izledin.", rarity: "common", event: "episode_watched", threshold: 25, rewardXp: 30, symbol: "moon" },
  { id: "konuskan", title: "Konuşkan", description: "50 yorum yaptın.", rarity: "rare", event: "comment_created", threshold: 50, rewardXp: 80, symbol: "wave" },
  { id: "maratoncu", title: "Maratoncu", description: "100 bölüm izledin.", rarity: "rare", event: "episode_watched", threshold: 100, rewardXp: 100, symbol: "bolt" },
  { id: "kutuphaneci", title: "Kütüphaneci", description: "10 özel liste oluşturdun.", rarity: "rare", event: "list_created", threshold: 10, rewardXp: 60, symbol: "book" },
  { id: "davetci", title: "Davetçi", description: "Bir arkadaşını SerialAnime'ye davet ettin.", rarity: "rare", event: "invite_accepted", threshold: 1, rewardXp: 50, symbol: "ribbon" },
  { id: "kesifci", title: "Kâşif", description: "25 özel liste oluşturdun.", rarity: "rare", event: "list_created", threshold: 25, rewardXp: 140, symbol: "compass" },
  { id: "sadik_yolcu", title: "Sadık Yolcu", description: "50 kişiyi takip ettin.", rarity: "rare", event: "follow_created", threshold: 50, rewardXp: 120, symbol: "compass" },
  { id: "puan_avcisi", title: "Puan Avcısı", description: "100 animeye puan verdin.", rarity: "epic", event: "rating_given", threshold: 100, rewardXp: 260, symbol: "eye" },
  { id: "efsane_izleyici", title: "Efsane İzleyici", description: "1000 bölüm izledin.", rarity: "epic", event: "episode_watched", threshold: 1000, rewardXp: 500, symbol: "flame" },
  { id: "topluluk_sesi", title: "Topluluğun Sesi", description: "100 gönderi paylaştın.", rarity: "epic", event: "post_created", threshold: 100, rewardXp: 320, symbol: "crown" },
  { id: "elestirmen", title: "Eleştirmen", description: "250 yorum yazdın.", rarity: "legendary", event: "comment_created", threshold: 250, rewardXp: 800, symbol: "sakura" },
] as const;

export function getBadgeDefinition(id: string): BadgeDefinition | null {
  return BADGE_DEFINITIONS.find((badge) => badge.id === id) ?? null;
}

export function badgesForEvent(event: BadgeConditionEvent): BadgeDefinition[] {
  return BADGE_DEFINITIONS.filter((badge) => badge.event === event);
}
