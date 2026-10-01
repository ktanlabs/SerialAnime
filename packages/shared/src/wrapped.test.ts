import { describe, expect, it } from "vitest";
import { longestConsecutiveRun, monthKeyFor, monthLabelTr, monthRangeFor, previousMonthKey } from "./wrapped";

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
