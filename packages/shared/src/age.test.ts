import { describe, expect, it } from "vitest";
import { ageBracketFromBirthDate, calculateAge, getAgeBracket, parseBirthDate } from "./age";

const NOW = new Date("2026-09-20T10:00:00Z");

describe("parseBirthDate", () => {
  it("geçerli tarihi kabul eder", () => {
    expect(parseBirthDate("2000-02-29", NOW)).toEqual({ ok: true, value: "2000-02-29" });
  });

  it("biçim hatasını yakalar", () => {
    expect(parseBirthDate("20.09.2000", NOW)).toEqual({ ok: false, error: "format" });
    expect(parseBirthDate("", NOW)).toEqual({ ok: false, error: "format" });
  });

  it("var olmayan günü reddeder", () => {
    expect(parseBirthDate("2001-02-29", NOW)).toEqual({ ok: false, error: "invalid" });
    expect(parseBirthDate("2000-13-01", NOW)).toEqual({ ok: false, error: "invalid" });
    expect(parseBirthDate("2000-04-31", NOW)).toEqual({ ok: false, error: "invalid" });
  });

  it("gelecek tarihi ve çok eski yılı reddeder", () => {
    expect(parseBirthDate("2026-09-21", NOW)).toEqual({ ok: false, error: "future" });
    expect(parseBirthDate("2026-09-20", NOW)).toEqual({ ok: true, value: "2026-09-20" });
    expect(parseBirthDate("1899-12-31", NOW)).toEqual({ ok: false, error: "too_old" });
  });
});

describe("calculateAge", () => {
  it("doğum günü gelmediyse bir yıl eksik sayar", () => {
    expect(calculateAge("2008-09-21", NOW)).toBe(17);
  });

  it("doğum gününde yaşı tamamlar", () => {
    expect(calculateAge("2008-09-20", NOW)).toBe(18);
  });

  it("yılın başındaki doğum günlerini doğru sayar", () => {
    expect(calculateAge("2000-01-01", NOW)).toBe(26);
  });
});

describe("getAgeBracket", () => {
  it("sınırları doğru ayırır", () => {
    expect(getAgeBracket(12)).toBe("under13");
    expect(getAgeBracket(13)).toBe("teen");
    expect(getAgeBracket(17)).toBe("teen");
    expect(getAgeBracket(18)).toBe("adult");
  });

  it("doğum tarihinden aralık üretir", () => {
    expect(ageBracketFromBirthDate("2013-09-21", NOW)).toBe("under13");
    expect(ageBracketFromBirthDate("2013-09-20", NOW)).toBe("teen");
    expect(ageBracketFromBirthDate("2008-09-21", NOW)).toBe("teen");
    expect(ageBracketFromBirthDate("2008-09-20", NOW)).toBe("adult");
  });
});
