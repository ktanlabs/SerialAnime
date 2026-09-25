import { describe, expect, it } from "vitest";
import { formatXp, levelFromXp, xpForLevel } from "./xp";

describe("xpForLevel", () => {
  it("1. seviye 0 XP gerektirir", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(0)).toBe(0);
  });

  it("seviye arttıkça gereken XP hızlanarak artar", () => {
    const l2 = xpForLevel(2);
    const l3 = xpForLevel(3);
    const l10 = xpForLevel(10);
    expect(l2).toBeGreaterThan(0);
    expect(l3 - l2).toBeGreaterThan(0);
    expect(l10).toBeGreaterThan(l3 * 2);
  });
});

describe("levelFromXp", () => {
  it("0 XP'de 1. seviyedir, ilerleme 0'dır", () => {
    const result = levelFromXp(0);
    expect(result.level).toBe(1);
    expect(result.progress).toBe(0);
  });

  it("tam seviye eşiğinde o seviyeye geçer", () => {
    const threshold = xpForLevel(5);
    expect(levelFromXp(threshold).level).toBe(5);
    expect(levelFromXp(threshold - 1).level).toBe(4);
  });

  it("seviye içi ilerlemeyi 0–1 arasında hesaplar", () => {
    const start = xpForLevel(3);
    const end = xpForLevel(4);
    const mid = Math.round((start + end) / 2);
    const result = levelFromXp(mid);
    expect(result.level).toBe(3);
    expect(result.progress).toBeGreaterThan(0.3);
    expect(result.progress).toBeLessThan(0.7);
  });

  it("negatif ya da kesirli XP'yi güvenle işler", () => {
    expect(levelFromXp(-50).level).toBe(1);
    expect(levelFromXp(12.9).totalXp).toBe(12);
  });
});

describe("formatXp", () => {
  it("binlik ayraçla Türkçe biçimler", () => {
    expect(formatXp(12450)).toBe("12.450");
    expect(formatXp(0)).toBe("0");
  });
});
