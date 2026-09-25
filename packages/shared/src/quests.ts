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
