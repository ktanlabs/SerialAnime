import { describe, expect, it } from "vitest";
import { isNewYearSeason } from "./seasonal";

describe("new year season window", () => {
  it("is active from 15 December to 6 January", () => {
    expect(isNewYearSeason(new Date(2026, 11, 14))).toBe(false);
    expect(isNewYearSeason(new Date(2026, 11, 15))).toBe(true);
    expect(isNewYearSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 1))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 6))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 7))).toBe(false);
  });

  it("is inactive in other months", () => {
    expect(isNewYearSeason(new Date(2026, 6, 1))).toBe(false);
    expect(isNewYearSeason(new Date(2026, 10, 30))).toBe(false);
  });
});
