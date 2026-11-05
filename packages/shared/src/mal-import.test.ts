import { describe, expect, it } from "vitest";
import { mapMalEntry, mapMalStatus, parseMalDate } from "./mal-import";

describe("mapMalStatus", () => {
  it("MAL durumlarını kütüphane durumlarına çevirir", () => {
    expect(mapMalStatus("plan_to_watch")).toBe("planned");
    expect(mapMalStatus("on_hold")).toBe("on_hold");
    expect(mapMalStatus("completed")).toBe("completed");
    expect(mapMalStatus("toString")).toBeNull();
    expect(mapMalStatus(undefined)).toBeNull();
  });
});

describe("parseMalDate", () => {
  it("tam, ay-yıl ve yıl biçimlerini çözer; geçersizi reddeder", () => {
    expect(parseMalDate("2020-05-17")?.toISOString()).toBe("2020-05-17T00:00:00.000Z");
    expect(parseMalDate("2020-05")?.toISOString()).toBe("2020-05-01T00:00:00.000Z");
    expect(parseMalDate("2020")?.toISOString()).toBe("2020-01-01T00:00:00.000Z");
    expect(parseMalDate("2020-02-30")).toBeNull();
    expect(parseMalDate("bugün")).toBeNull();
    expect(parseMalDate(undefined)).toBeNull();
  });
});

describe("mapMalEntry", () => {
  it("tam kaydı çevirir", () => {
    const row = mapMalEntry({
      node: { id: 16498 },
      list_status: { status: "completed", score: 9, num_episodes_watched: 25, start_date: "2020-01-02", finish_date: "2020-02-03" },
    });
    expect(row).toEqual({
      malId: 16498,
      status: "completed",
      episodesWatched: 25,
      ratingHalfSteps: 9,
      startedAt: new Date("2020-01-02T00:00:00.000Z"),
      completedAt: new Date("2020-02-03T00:00:00.000Z"),
    });
  });

  it("puan 0 ise puansız, tamamlanmamışta bitiş tarihi yok sayılır", () => {
    const row = mapMalEntry({ node: { id: 1 }, list_status: { status: "watching", score: 0, num_episodes_watched: 3, finish_date: "2021-01-01" } });
    expect(row?.ratingHalfSteps).toBeNull();
    expect(row?.completedAt).toBeNull();
    expect(row?.episodesWatched).toBe(3);
  });

  it("geçersiz kimlik ya da bilinmeyen durumu atlar", () => {
    expect(mapMalEntry({ node: { id: 0 }, list_status: { status: "watching" } })).toBeNull();
    expect(mapMalEntry({ node: { id: 5 }, list_status: { status: "???" } })).toBeNull();
    expect(mapMalEntry({ node: { id: 5 } })).toBeNull();
  });
});
