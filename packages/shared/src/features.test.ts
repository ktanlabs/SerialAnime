import { describe, expect, it } from "vitest";
import { FEATURES, isFeatureEnabled } from "./features";

describe("FEATURES", () => {
  it("XP Market ve kozmetikleri açık tutar", () => {
    expect(FEATURES.xpMarket).toBe(true);
    expect(FEATURES.cosmetics).toBe(true);
    expect(isFeatureEnabled("xpMarket")).toBe(true);
    expect(isFeatureEnabled("cosmetics")).toBe(true);
  });
});
