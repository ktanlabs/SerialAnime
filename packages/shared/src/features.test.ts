import { describe, expect, it } from "vitest";
import { FEATURES, isFeatureEnabled } from "./features";

describe("FEATURES", () => {
  it("XP Market ve kozmetikleri kapalı tutar", () => {
    expect(FEATURES.xpMarket).toBe(false);
    expect(FEATURES.cosmetics).toBe(false);
    expect(isFeatureEnabled("xpMarket")).toBe(false);
    expect(isFeatureEnabled("cosmetics")).toBe(false);
  });
});
