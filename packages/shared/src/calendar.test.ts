import { describe, expect, it } from "vitest";
import { formatLocalTime, groupAiringByLocalDay, localDayKey, type AiringEntry } from "./calendar";

const entry = (airingAt: string, animeId: number): AiringEntry => ({
  animeId,
  slug: `a-${animeId}`,
  title: `Anime ${animeId}`,
  coverUrl: null,
  episode: 1,
  airingAt,
});

describe("localDayKey / formatLocalTime", () => {
  it("UTC gece yarısına yakın yayını Türkiye saatiyle ertesi güne yazar", () => {
    expect(localDayKey("2026-09-20T21:30:00Z", "Europe/Istanbul")).toBe("2026-09-21");
    expect(localDayKey("2026-09-20T21:30:00Z", "UTC")).toBe("2026-09-20");
    expect(localDayKey("2026-09-20T21:30:00Z", "America/Los_Angeles")).toBe("2026-09-20");
  });

  it("yerel saati 24 saatlik biçimle gösterir", () => {
    expect(formatLocalTime("2026-09-20T21:30:00Z", "Europe/Istanbul")).toBe("00:30");
    expect(formatLocalTime("2026-09-20T14:05:00Z", "Europe/Istanbul")).toBe("17:05");
  });
});

describe("groupAiringByLocalDay", () => {
  const entries = [
    entry("2026-09-21T10:00:00Z", 3),
    entry("2026-09-20T21:30:00Z", 1),
    entry("2026-09-20T12:00:00Z", 2),
  ];

  it("yerel güne göre gruplar ve zamana göre sıralar", () => {
    const days = groupAiringByLocalDay(entries, "Europe/Istanbul");
    expect(days.map((d) => d.dayKey)).toEqual(["2026-09-20", "2026-09-21"]);
    expect(days[0]?.entries.map((e) => e.animeId)).toEqual([2]);
    expect(days[1]?.entries.map((e) => e.animeId)).toEqual([1, 3]);
  });

  it("saat dilimi değişince gruplar değişir", () => {
    const days = groupAiringByLocalDay(entries, "UTC");
    expect(days[0]?.entries.map((e) => e.animeId)).toEqual([2, 1]);
    expect(days[1]?.entries.map((e) => e.animeId)).toEqual([3]);
  });

  it("boş listede boş döner ve girdiyi değiştirmez", () => {
    expect(groupAiringByLocalDay([], "UTC")).toEqual([]);
    expect(entries[0]?.animeId).toBe(3);
  });
});
