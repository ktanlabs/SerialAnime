import { describe, expect, it } from "vitest";
import { longestConsecutiveRun, monthKeyFor, monthLabelTr, monthRangeFor, previousMonthKey, wrappedWindow } from "./wrapped";

describe("monthKeyFor / previousMonthKey", () => {
  it("UTC ay-yıl anahtarı üretir", () => {
    expect(monthKeyFor(new Date("2026-09-20T23:00:00Z"))).toBe("2026-09");
  });

  it("bir önceki ayı hesaplar, yıl sınırını doğru geçer", () => {
    expect(previousMonthKey(new Date("2026-09-15T00:00:00Z"))).toBe("2026-08");
    expect(previousMonthKey(new Date("2026-01-15T00:00:00Z"))).toBe("2025-12");
  });
});

describe("monthRangeFor / monthLabelTr", () => {
  it("ay aralığını doğru (bitiş hariç) hesaplar", () => {
    const range = monthRangeFor("2026-09");
    expect(range.start.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-10-01T00:00:00.000Z");
  });

  it("Aralık'tan Ocak'a yıl sınırını doğru geçer", () => {
    const range = monthRangeFor("2026-12");
    expect(range.end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("Türkçe ay adı üretir", () => {
    expect(monthLabelTr("2026-09")).toBe("Eylül 2026");
  });

  it("geçersiz anahtarda hata verir", () => {
    expect(() => monthRangeFor("2026-9")).toThrow();
    expect(() => monthRangeFor("eylül")).toThrow();
  });
});

describe("longestConsecutiveRun", () => {
  it("ardışık günleri bulur", () => {
    expect(longestConsecutiveRun(["2026-09-01", "2026-09-02", "2026-09-03"])).toBe(3);
  });

  it("aradaki boşluğu doğru keser", () => {
    expect(longestConsecutiveRun(["2026-09-01", "2026-09-02", "2026-09-05", "2026-09-06", "2026-09-07"])).toBe(3);
  });

  it("tekrarlı ve sırasız günleri doğru işler", () => {
    expect(longestConsecutiveRun(["2026-09-03", "2026-09-01", "2026-09-02", "2026-09-02"])).toBe(3);
  });

  it("boş listede 0, tek günde 1 döner", () => {
    expect(longestConsecutiveRun([])).toBe(0);
    expect(longestConsecutiveRun(["2026-09-01"])).toBe(1);
  });

  it("ay sınırını doğru geçer", () => {
    expect(longestConsecutiveRun(["2026-08-31", "2026-09-01"])).toBe(2);
  });

  it("girdi dizisini değiştirmez", () => {
    const input = ["2026-09-02", "2026-09-01"];
    longestConsecutiveRun(input);
    expect(input).toEqual(["2026-09-02", "2026-09-01"]);
  });
});

describe("wrappedWindow", () => {
  it("ayın son 7 gününde açıktır", () => {
    const inside = wrappedWindow(new Date("2026-11-25T12:00:00Z"));
    expect(inside.isOpen).toBe(true);
    expect(inside.periodKey).toBe("2026-11");
    expect(inside.msUntilOpen).toBe(0);
    expect(inside.closesAt.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });

  it("ayın başında kapalıdır ve açılışa kalan süreyi verir", () => {
    const before = wrappedWindow(new Date("2026-11-13T00:00:00Z"));
    expect(before.isOpen).toBe(false);
    expect(before.opensAt.toISOString()).toBe("2026-11-24T00:00:00.000Z");
    expect(before.msUntilOpen).toBe(11 * 24 * 60 * 60 * 1000);
    expect(before.msRemaining).toBe(0);
  });

  it("kısa ayda da son yedi günü kapsar", () => {
    const feb = wrappedWindow(new Date("2026-02-22T10:00:00Z"));
    expect(feb.isOpen).toBe(true);
    expect(feb.opensAt.toISOString()).toBe("2026-02-22T00:00:00.000Z");
  });
});
