import { describe, expect, it } from "vitest";
import { BADGE_DEFINITIONS, badgesForEvent, getBadgeDefinition } from "./badges";

describe("rozet tanımları", () => {
  it("tüm kimlikler benzersizdir", () => {
    const ids = BADGE_DEFINITIONS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("eşik değeri pozitiftir", () => {
    expect(BADGE_DEFINITIONS.every((b) => b.threshold > 0)).toBe(true);
  });

  it("kimlikle bulur, olmayanda null döner", () => {
    expect(getBadgeDefinition("ilk_adim")?.title).toBe("İlk Adım");
    expect(getBadgeDefinition("yok")).toBeNull();
  });

  it("olaya göre filtreler", () => {
    const watched = badgesForEvent("episode_watched");
    expect(watched.map((b) => b.id).sort()).toEqual(["efsane_izleyici", "gece_kusu", "maratoncu"]);
  });
});
