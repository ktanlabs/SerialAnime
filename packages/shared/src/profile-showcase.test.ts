import { describe, expect, it } from "vitest";
import {
  BADGE_SHOWCASE_LIMIT,
  SOCIAL_LINKS_LIMIT,
  SHOWCASE_ANIME_LIMIT,
  normalizeShowcaseAnimeIds,
  normalizeShowcaseBadgeIds,
  normalizeSocialLinkUrl,
  normalizeSocialLinks,
  storedSocialLinks,
} from "./profile-showcase";

describe("normalizeSocialLinkUrl", () => {
  it("yalnızca https adresleri kabul eder", () => {
    expect(normalizeSocialLinkUrl("https://ornek.com/yol")).toBe("https://ornek.com/yol");
    expect(normalizeSocialLinkUrl("http://ornek.com")).toBeNull();
    expect(normalizeSocialLinkUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeSocialLinkUrl("ornek.com")).toBeNull();
  });

  it("kimlik bilgisi taşıyan ve alan adı olmayan adresleri reddeder", () => {
    expect(normalizeSocialLinkUrl("https://kullanici:sifre@ornek.com")).toBeNull();
    expect(normalizeSocialLinkUrl("https://localhost/profil")).toBeNull();
  });

  it("boş ve aşırı uzun değerleri reddeder", () => {
    expect(normalizeSocialLinkUrl("   ")).toBeNull();
    expect(normalizeSocialLinkUrl(`https://ornek.com/${"a".repeat(250)}`)).toBeNull();
  });
});

describe("normalizeSocialLinks", () => {
  it("geçerli satırları normalize eder", () => {
    expect(
      normalizeSocialLinks([
        { label: "x", url: "https://x.com/serialanime" },
        { label: "website", url: " https://serialanime.com " },
      ]),
    ).toEqual([
      { label: "x", url: "https://x.com/serialanime" },
      { label: "website", url: "https://serialanime.com/" },
    ]);
  });

  it("aynı etiketi iki kez reddeder", () => {
    expect(
      normalizeSocialLinks([
        { label: "x", url: "https://x.com/a" },
        { label: "x", url: "https://x.com/b" },
      ]),
    ).toBeNull();
  });

  it("bilinmeyen etiketi ve fazla satırı reddeder", () => {
    expect(normalizeSocialLinks([{ label: "myspace", url: "https://myspace.com/a" }])).toBeNull();
    const tooMany = Array.from({ length: SOCIAL_LINKS_LIMIT + 1 }, (_, index) => ({
      label: "website",
      url: `https://ornek.com/${index}`,
    }));
    expect(normalizeSocialLinks(tooMany)).toBeNull();
  });

  it("dizi olmayan girdiyi reddeder", () => {
    expect(normalizeSocialLinks(null)).toBeNull();
    expect(normalizeSocialLinks({ label: "x" })).toBeNull();
  });
});

describe("normalizeShowcaseAnimeIds", () => {
  it("tekrarsız pozitif kimlikleri kabul eder", () => {
    expect(normalizeShowcaseAnimeIds([5114, 42])).toEqual([5114, 42]);
    expect(normalizeShowcaseAnimeIds([])).toEqual([]);
  });

  it("tekrar, geçersiz sayı ve aşım reddedilir", () => {
    expect(normalizeShowcaseAnimeIds([1, 1])).toBeNull();
    expect(normalizeShowcaseAnimeIds([0])).toBeNull();
    expect(normalizeShowcaseAnimeIds(["1"])).toBeNull();
    expect(normalizeShowcaseAnimeIds(Array.from({ length: SHOWCASE_ANIME_LIMIT + 1 }, (_, i) => i + 1))).toBeNull();
  });
});

describe("normalizeShowcaseBadgeIds", () => {
  it("rozet kimliklerini kırpar ve sırayı korur", () => {
    expect(normalizeShowcaseBadgeIds([" ilk_adim", "gece_kusu"])).toEqual(["ilk_adim", "gece_kusu"]);
    expect(normalizeShowcaseBadgeIds([])).toEqual([]);
  });

  it("tekrarı, boş değeri ve sayıyı reddeder", () => {
    expect(normalizeShowcaseBadgeIds(["a", "a"])).toBeNull();
    expect(normalizeShowcaseBadgeIds(["   "])).toBeNull();
    expect(normalizeShowcaseBadgeIds([1])).toBeNull();
    expect(normalizeShowcaseBadgeIds(["a".repeat(65)])).toBeNull();
  });

  it("sınırı aşan ve dizi olmayan girdiyi reddeder", () => {
    expect(
      normalizeShowcaseBadgeIds(
        Array.from({ length: BADGE_SHOWCASE_LIMIT + 1 }, (_, index) => `rozet_${index}`),
      ),
    ).toBeNull();
    expect(normalizeShowcaseBadgeIds(null)).toBeNull();
  });
});

describe("storedSocialLinks", () => {
  it("bozuk eski satırları atlar", () => {
    expect(
      storedSocialLinks([
        { label: "x", url: "https://x.com/a" },
        { label: "x", url: "https://x.com/b" },
        { label: "instagram", url: "http://instagram.com/a" },
        { label: "youtube", url: "https://youtube.com/@a" },
      ]),
    ).toEqual([
      { label: "x", url: "https://x.com/a" },
      { label: "youtube", url: "https://youtube.com/@a" },
    ]);
  });

  it("dizi olmayan değerde boş liste döner", () => {
    expect(storedSocialLinks(null)).toEqual([]);
  });
});
