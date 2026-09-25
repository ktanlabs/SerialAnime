import { describe, expect, it } from "vitest";
import { MARKET_ITEMS, getMarketItem, planPurchase } from "./market";

describe("market kataloğu", () => {
  it("tüm kimlikler benzersizdir ve fiyat pozitiftir", () => {
    const ids = MARKET_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(MARKET_ITEMS.every((item) => item.priceCredits > 0)).toBe(true);
  });

  it("kimlikle bulur, olmayanda null döner", () => {
    expect(getMarketItem("frame_sakura")?.title).toBe("Sakura Çerçeve");
    expect(getMarketItem("yok")).toBeNull();
  });
});

describe("planPurchase", () => {
  it("yeterli bakiye ve sahiplik yoksa satın almayı onaylar", () => {
    const result = planPurchase("frame_sakura", 200, false);
    expect(result).toEqual({ ok: true, value: getMarketItem("frame_sakura") });
  });

  it("olmayan öğeyi reddeder", () => {
    expect(planPurchase("yok", 1000, false)).toEqual({ ok: false, error: "not_found" });
  });

  it("zaten sahip olunanı reddeder", () => {
    expect(planPurchase("frame_sakura", 1000, true)).toEqual({ ok: false, error: "already_owned" });
  });

  it("yetersiz bakiyeyi reddeder", () => {
    expect(planPurchase("frame_sakura", 10, false)).toEqual({ ok: false, error: "insufficient_credits" });
  });
});
