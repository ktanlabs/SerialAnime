import { describe, expect, it } from "vitest";
import {
  MARKET_ITEMS,
  MARKET_RARITY_ORDER,
  MARKET_SHELF_KINDS,
  getMarketItem,
  isLegacyMarketItem,
  marketShelfItems,
  planPurchase,
} from "./market";

describe("market kataloğu", () => {
  it("tüm kimlikler benzersizdir ve fiyat pozitiftir", () => {
    const ids = MARKET_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(MARKET_ITEMS.every((item) => item.priceCredits > 0)).toBe(true);
  });

  it("her öğe bir raf türünde, nadirlikte ve koleksiyonda tanımlıdır", () => {
    for (const item of MARKET_ITEMS) {
      expect(MARKET_SHELF_KINDS).toContain(item.kind);
      expect(MARKET_RARITY_ORDER[item.rarity]).toBeTypeOf("number");
      expect(item.collection.length).toBeGreaterThan(0);
      expect(item.value.length).toBeGreaterThan(0);
    }
  });

  it("mitik öğeler en az bir destansıdan pahalıdır", () => {
    const mythic = MARKET_ITEMS.filter((item) => item.rarity === "mythic");
    const epic = MARKET_ITEMS.filter((item) => item.rarity === "epic");
    expect(Math.min(...mythic.map((item) => item.priceCredits))).toBeGreaterThan(
      Math.min(...epic.map((item) => item.priceCredits)),
    );
  });

  it("vitrin yalnızca satılabilir türleri döndürür", () => {
    expect(marketShelfItems().every((item) => item.kind !== "badge_showcase_slot")).toBe(true);
  });

  it("kimlikle bulur, eski katalog öğesini de çözer ama satmaz", () => {
    expect(getMarketItem("frame_kintsugi")?.title).toBe("Kintsugi Halkası");
    expect(getMarketItem("frame_sakura")?.title).toBe("Sakura Çerçeve");
    expect(isLegacyMarketItem("frame_sakura")).toBe(true);
    expect(planPurchase("frame_sakura", 10_000, false)).toEqual({ ok: false, error: "not_found" });
    expect(getMarketItem("yok")).toBeNull();
  });
});

describe("planPurchase", () => {
  it("yeterli bakiye ve sahiplik yoksa satın almayı onaylar", () => {
    const result = planPurchase("frame_kintsugi", 1000, false);
    expect(result).toEqual({ ok: true, value: getMarketItem("frame_kintsugi") });
  });

  it("olmayan öğeyi reddeder", () => {
    expect(planPurchase("yok", 1000, false)).toEqual({ ok: false, error: "not_found" });
  });

  it("zaten sahip olunanı reddeder", () => {
    expect(planPurchase("frame_kintsugi", 1000, true)).toEqual({ ok: false, error: "already_owned" });
  });

  it("yetersiz bakiyeyi reddeder", () => {
    expect(planPurchase("frame_kintsugi", 10, false)).toEqual({ ok: false, error: "insufficient_credits" });
  });
});
