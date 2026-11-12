export const QUEST_KINDS = ["onboarding", "daily", "weekly", "seasonal"] as const;
export type QuestKind = (typeof QUEST_KINDS)[number];

/** Bir görevi tetikleyen ham olay türleri. Yeni bir görev eklemek çoğu zaman yeni bir tür eklemeden yapılır. */
export const QUEST_EVENTS = [
  "post_created",
  "episode_watched",
  "follow_created",
  "comment_created",
  "list_created",
  "rating_given",
] as const;
export type QuestEvent = (typeof QUEST_EVENTS)[number];

export interface QuestDefinition {
  id: string;
  kind: QuestKind;
  title: string;
  description: string;
  event: QuestEvent;
  /** Bu olaydan kaç kez gerekiyor. */
  target: number;
  rewardXp: number;
  rewardCredits: number;
}

/**
 * Görev tanımları (Modül 9). Kod içinde sabit — DB'de yalnızca İLERLEME tutulur (`user_quests`).
 * Yeni görev eklemek bir dağıtımdır (istenen davranış: görevler ürün kararıdır, admin panelinden
 * canlı düzenleme Faz 7'de `feature_flags`/`quests` yönetim ekranına taşınabilir).
 */
export const QUEST_DEFINITIONS: readonly QuestDefinition[] = [
  {
    id: "onboarding_first_post",
    kind: "onboarding",
    title: "İlk gönderini paylaş",
    description: "Toplulukta bir şeyler paylaş.",
    event: "post_created",
    target: 1,
    rewardXp: 30,
    rewardCredits: 20,
  },
  {
    id: "onboarding_first_follow",
    kind: "onboarding",
    title: "Birini takip et",
    description: "İlgi çekici birini takip et.",
    event: "follow_created",
    target: 1,
    rewardXp: 20,
    rewardCredits: 10,
  },
  {
    id: "onboarding_first_episode",
    kind: "onboarding",
    title: "İlk bölümünü izle",
    description: "Bir anime bölümünü %80 tamamla.",
    event: "episode_watched",
    target: 1,
    rewardXp: 30,
    rewardCredits: 20,
  },
  {
    id: "onboarding_first_rating",
    kind: "onboarding",
    title: "İlk puanını ver",
    description: "Bir animeye yıldızla puan ver.",
    event: "rating_given",
    target: 1,
    rewardXp: 15,
    rewardCredits: 10,
  },
  {
    id: "daily_watch_2",
    kind: "daily",
    title: "Günlük: 2 bölüm izle",
    description: "Bugün 2 bölüm tamamla.",
    event: "episode_watched",
    target: 2,
    rewardXp: 25,
    rewardCredits: 15,
  },
  {
    id: "daily_post_1",
    kind: "daily",
    title: "Günlük: bir şey paylaş",
    description: "Bugün bir gönderi ya da yorum yap.",
    event: "post_created",
    target: 1,
    rewardXp: 10,
    rewardCredits: 5,
  },
  {
    id: "weekly_watch_10",
    kind: "weekly",
    title: "Haftalık: 10 bölüm izle",
    description: "Bu hafta 10 bölüm tamamla.",
    event: "episode_watched",
    target: 10,
    rewardXp: 120,
    rewardCredits: 80,
  },
  {
    id: "onboarding_first_comment",
    kind: "onboarding",
    title: "İlk yorumunu yaz",
    description: "Bir bölüm ya da gönderiye yorum yap.",
    event: "comment_created",
    target: 1,
    rewardXp: 20,
    rewardCredits: 15,
  },
  {
    id: "onboarding_first_list",
    kind: "onboarding",
    title: "İlk listeni oluştur",
    description: "İzlediklerini bir listede topla.",
    event: "list_created",
    target: 1,
    rewardXp: 25,
    rewardCredits: 20,
  },
  {
    id: "daily_comment_2",
    kind: "daily",
    title: "Günlük: 2 yorum yap",
    description: "Bugün iki sohbete katıl.",
    event: "comment_created",
    target: 2,
    rewardXp: 15,
    rewardCredits: 10,
  },
  {
    id: "daily_rate_1",
    kind: "daily",
    title: "Günlük: bir animeyi puanla",
    description: "Bugün bir animeye yıldız ver.",
    event: "rating_given",
    target: 1,
    rewardXp: 10,
    rewardCredits: 8,
  },
  {
    id: "daily_follow_1",
    kind: "daily",
    title: "Günlük: yeni birini takip et",
    description: "Toplulukta yeni bir isim keşfet.",
    event: "follow_created",
    target: 1,
    rewardXp: 10,
    rewardCredits: 5,
  },
  {
    id: "daily_watch_4",
    kind: "daily",
    title: "Günlük: 4 bölüm izle",
    description: "Maraton modu: bugün dört bölüm.",
    event: "episode_watched",
    target: 4,
    rewardXp: 45,
    rewardCredits: 30,
  },
  {
    id: "weekly_comment_5",
    kind: "weekly",
    title: "Haftalık: 5 yorum yap",
    description: "Bu hafta topluluğa katkı yap.",
    event: "comment_created",
    target: 5,
    rewardXp: 70,
    rewardCredits: 45,
  },
  {
    id: "weekly_post_3",
    kind: "weekly",
    title: "Haftalık: 3 gönderi paylaş",
    description: "Bu hafta üç gönderi yayınla.",
    event: "post_created",
    target: 3,
    rewardXp: 80,
    rewardCredits: 55,
  },
  {
    id: "weekly_rate_5",
    kind: "weekly",
    title: "Haftalık: 5 anime puanla",
    description: "Bu hafta beş animeye puan ver.",
    event: "rating_given",
    target: 5,
    rewardXp: 60,
    rewardCredits: 40,
  },
  {
    id: "weekly_list_1",
    kind: "weekly",
    title: "Haftalık: yeni bir liste",
    description: "Bu hafta bir liste oluştur.",
    event: "list_created",
    target: 1,
    rewardXp: 50,
    rewardCredits: 35,
  },
  {
    id: "weekly_follow_3",
    kind: "weekly",
    title: "Haftalık: 3 kişiyi takip et",
    description: "Bu hafta üç yeni takip ekle.",
    event: "follow_created",
    target: 3,
    rewardXp: 40,
    rewardCredits: 25,
  },
  {
    id: "seasonal_watch_50",
    kind: "seasonal",
    title: "Sezon: 50 bölüm izle",
    description: "Sezon boyunca elli bölüm tamamla.",
    event: "episode_watched",
    target: 50,
    rewardXp: 500,
    rewardCredits: 350,
  },
  {
    id: "seasonal_post_10",
    kind: "seasonal",
    title: "Sezon: 10 gönderi paylaş",
    description: "Sezonun konuşulan ismi ol.",
    event: "post_created",
    target: 10,
    rewardXp: 300,
    rewardCredits: 200,
  },
  {
    id: "seasonal_list_3",
    kind: "seasonal",
    title: "Sezon: 3 liste hazırla",
    description: "Sezon boyunca üç liste oluştur.",
    event: "list_created",
    target: 3,
    rewardXp: 220,
    rewardCredits: 150,
  },
  {
    id: "onboarding_episode_5",
    kind: "onboarding",
    title: "Isınma turu: 5 bölüm",
    description: "İlk beş bölümünü tamamla.",
    event: "episode_watched",
    target: 5,
    rewardXp: 45,
    rewardCredits: 30,
  },
  {
    id: "onboarding_comment_3",
    kind: "onboarding",
    title: "Sohbete katıl",
    description: "Üç yorum yaz.",
    event: "comment_created",
    target: 3,
    rewardXp: 30,
    rewardCredits: 20,
  },
  {
    id: "daily_watch_1",
    kind: "daily",
    title: "Günlük: bir bölüm izle",
    description: "Güne küçük bir başlangıç yap.",
    event: "episode_watched",
    target: 1,
    rewardXp: 8,
    rewardCredits: 5,
  },
  {
    id: "daily_post_2",
    kind: "daily",
    title: "Günlük: 2 gönderi paylaş",
    description: "Bugün iki gönderi yayınla.",
    event: "post_created",
    target: 2,
    rewardXp: 20,
    rewardCredits: 12,
  },
  {
    id: "daily_list_1",
    kind: "daily",
    title: "Günlük: bir liste oluştur",
    description: "Bugün bir liste hazırla.",
    event: "list_created",
    target: 1,
    rewardXp: 15,
    rewardCredits: 10,
  },
  {
    id: "weekly_watch_20",
    kind: "weekly",
    title: "Haftalık: 20 bölüm izle",
    description: "Bu hafta yirmi bölüm bitir.",
    event: "episode_watched",
    target: 20,
    rewardXp: 200,
    rewardCredits: 140,
  },
  {
    id: "weekly_follow_5",
    kind: "weekly",
    title: "Haftalık: 5 kişiyi takip et",
    description: "Bu hafta beş yeni takip ekle.",
    event: "follow_created",
    target: 5,
    rewardXp: 55,
    rewardCredits: 35,
  },
  {
    id: "seasonal_comment_25",
    kind: "seasonal",
    title: "Sezon: 25 yorum",
    description: "Sezon boyunca yirmi beş yorum yap.",
    event: "comment_created",
    target: 25,
    rewardXp: 260,
    rewardCredits: 180,
  },
  {
    id: "seasonal_rate_20",
    kind: "seasonal",
    title: "Sezon: 20 anime puanla",
    description: "Sezon boyunca yirmi animeye puan ver.",
    event: "rating_given",
    target: 20,
    rewardXp: 240,
    rewardCredits: 160,
  },
  {
    id: "seasonal_follow_10",
    kind: "seasonal",
    title: "Sezon: 10 takip",
    description: "Sezon boyunca on kişiyi takip et.",
    event: "follow_created",
    target: 10,
    rewardXp: 180,
    rewardCredits: 120,
  },
];

export function getQuestDefinition(id: string): QuestDefinition | null {
  return QUEST_DEFINITIONS.find((quest) => quest.id === id) ?? null;
}

export function questsForEvent(event: QuestEvent, kind?: QuestKind): QuestDefinition[] {
  return QUEST_DEFINITIONS.filter((quest) => quest.event === event && (kind === undefined || quest.kind === kind));
}

export interface QuestProgressState {
  progress: number;
  completedAt: string | null;
}

/** Bir olay geldiğinde ilerlemeyi günceller. Tamamlanmış görev bir daha ilerlemez (ekstra ödül vermez). */
export function advanceQuestProgress(
  quest: QuestDefinition,
  current: QuestProgressState,
  now: string,
): QuestProgressState {
  if (current.completedAt !== null) return current;
  const progress = Math.min(current.progress + 1, quest.target);
  return { progress, completedAt: progress >= quest.target ? now : null };
}

/** Periyodik görevlerin (günlük/haftalık) sıfırlanma anahtarı: "2026-09-20" ya da "2026-W38". */
export function periodKeyFor(kind: QuestKind, now: Date = new Date()): string | null {
  if (kind === "daily") {
    return now.toISOString().slice(0, 10);
  }
  if (kind === "weekly") {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dayNumber = (date.getUTCDay() + 6) % 7; // Pazartesi = 0
    date.setUTCDate(date.getUTCDate() - dayNumber + 3); // o haftanın Perşembesi (ISO hafta kuralı)
    const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
    const week = 1 + Math.round(((date.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
    return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
  }
  return null; // onboarding ve seasonal periyodik değildir (tek seferlik / elle yönetilir)
}
