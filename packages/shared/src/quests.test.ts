import { describe, expect, it } from "vitest";
import {
  QUEST_DEFINITIONS,
  advanceQuestProgress,
  getQuestDefinition,
  periodKeyFor,
  questsForEvent,
  type QuestDefinition,
} from "./quests";

describe("görev tanımları", () => {
  it("tüm kimlikler benzersizdir", () => {
    const ids = QUEST_DEFINITIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("kimlikle bulur, olmayanda null döner", () => {
    expect(getQuestDefinition("onboarding_first_post")?.title).toBe("İlk gönderini paylaş");
    expect(getQuestDefinition("yok")).toBeNull();
  });

  it("olaya göre filtreler", () => {
    const watched = questsForEvent("episode_watched");
    expect(watched.length).toBeGreaterThan(0);
    expect(watched.every((q) => q.event === "episode_watched")).toBe(true);
  });

  it("tür filtresiyle daraltır", () => {
    const daily = questsForEvent("episode_watched", "daily");
    expect(daily.map((q) => q.id)).toContain("daily_watch_2");
    expect(daily.every((q) => q.kind === "daily" && q.event === "episode_watched")).toBe(true);
  });
});

describe("advanceQuestProgress", () => {
  const quest: QuestDefinition = {
    id: "t",
    kind: "daily",
    title: "t",
    description: "t",
    event: "post_created",
    target: 3,
    rewardXp: 10,
    rewardCredits: 5,
  };

  it("hedefe ulaşana kadar ilerler", () => {
    let state: { progress: number; completedAt: string | null } = { progress: 0, completedAt: null };
    state = advanceQuestProgress(quest, state, "2026-09-20T10:00:00Z");
    expect(state).toEqual({ progress: 1, completedAt: null });
    state = advanceQuestProgress(quest, state, "2026-09-20T11:00:00Z");
    state = advanceQuestProgress(quest, state, "2026-09-20T12:00:00Z");
    expect(state).toEqual({ progress: 3, completedAt: "2026-09-20T12:00:00Z" });
  });

  it("tamamlanmış görevi bir daha ilerletmez", () => {
    const completed = { progress: 3, completedAt: "2026-09-20T12:00:00Z" };
    expect(advanceQuestProgress(quest, completed, "2026-09-21T00:00:00Z")).toBe(completed);
  });

  it("ilerleme hedefi asla aşmaz", () => {
    const oneToGo = { progress: 2, completedAt: null };
    const result = advanceQuestProgress(quest, oneToGo, "now");
    expect(result.progress).toBeLessThanOrEqual(quest.target);
  });
});

describe("periodKeyFor", () => {
  it("günlük anahtar tarih bazlıdır", () => {
    expect(periodKeyFor("daily", new Date("2026-09-20T23:59:00Z"))).toBe("2026-09-20");
  });

  it("haftalık anahtar ISO hafta numarası üretir ve hafta boyunca sabit kalır", () => {
    const monday = periodKeyFor("weekly", new Date("2026-09-21T01:00:00Z"));
    const sunday = periodKeyFor("weekly", new Date("2026-09-27T22:00:00Z"));
    expect(monday).toBe(sunday);
    expect(monday).toMatch(/^2026-W\d{2}$/);
  });

  it("yıl başı/sonu sınırında doğru ISO hafta üretir", () => {
    expect(periodKeyFor("weekly", new Date("2027-01-01T00:00:00Z"))).toBe("2026-W53");
  });

  it("periyodik olmayan türlerde null döner", () => {
    expect(periodKeyFor("onboarding")).toBeNull();
    expect(periodKeyFor("seasonal")).toBeNull();
  });
});
