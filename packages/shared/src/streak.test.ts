import { describe, expect, it } from "vitest";
import {
  buildStreakWeek,
  shiftStreakDayKey,
  streakDayKey,
  streakMilestoneIn,
  streakState,
  streakWeekday,
} from "./streak";

describe("streakDayKey", () => {
  it("günü Europe/Istanbul'a göre verir", () => {
    // 21:30 UTC = 00:30 (ertesi gün) İstanbul.
    expect(streakDayKey(new Date("2026-11-19T21:30:00Z"))).toBe("2026-11-20");
    expect(streakDayKey(new Date("2026-11-19T20:59:00Z"))).toBe("2026-11-19");
  });
});

describe("shiftStreakDayKey", () => {
  it("ay ve yıl sınırlarını doğru geçer", () => {
    expect(shiftStreakDayKey("2026-11-19", 1)).toBe("2026-11-20");
    expect(shiftStreakDayKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftStreakDayKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftStreakDayKey("2026-11-19", -7)).toBe("2026-11-12");
  });
});

describe("buildStreakWeek", () => {
  it("yedi günü sırayla, bugün sonda üretir", () => {
    const week = buildStreakWeek("2026-11-19", new Set(["2026-11-18", "2026-11-19"]));
    expect(week).toHaveLength(7);
    expect(week[0]?.day).toBe("2026-11-13");
    expect(week[6]).toMatchObject({ day: "2026-11-19", today: true, active: true });
    expect(week[5]).toMatchObject({ day: "2026-11-18", today: false, active: true });
    expect(week[4]?.active).toBe(false);
  });

  it("hafta günlerini Türkçe kısaltır", () => {
    expect(streakWeekday("2026-11-19")).toBe("Per");
  });
});

describe("streakState", () => {
  it("yeni, süren, risk altındaki ve bozulmuş seriyi ayırır", () => {
    expect(streakState({ current: 0, totalDays: 0, todayActive: false })).toBe("new");
    expect(streakState({ current: 4, totalDays: 4, todayActive: true })).toBe("active");
    expect(streakState({ current: 4, totalDays: 4, todayActive: false })).toBe("at-risk");
    expect(streakState({ current: 0, totalDays: 12, todayActive: false })).toBe("broken");
  });
});

describe("streakMilestoneIn", () => {
  it("sonraki haftalık eşiğe kalan günü verir", () => {
    expect(streakMilestoneIn(0)).toBe(7);
    expect(streakMilestoneIn(6)).toBe(1);
    expect(streakMilestoneIn(7)).toBe(7);
    expect(streakMilestoneIn(9)).toBe(5);
  });
});
