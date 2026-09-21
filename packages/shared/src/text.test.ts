import { describe, expect, it } from "vitest";
import { cleanDescription, isSafeYouTubeId, safeAniListImageUrl, slugify } from "./text";

describe("slugify", () => {
  it("Türkçe karakterleri ve aksanları sadeleştirir", () => {
    expect(slugify("Şeker Kız & Çılgın Ördek!")).toBe("seker-kiz-cilgin-ordek");
    expect(slugify("Pokémon: Ürün İşi")).toBe("pokemon-urun-isi");
  });

  it("Japonca gibi ASCII'ye dönüşmeyen başlıklar için yedek değer verir", () => {
    expect(slugify("進撃の巨人")).toBe("anime");
  });

  it("uzunluğu sınırlar ve sondaki tireyi atar", () => {
    const slug = slugify("a ".repeat(100), 11);
    expect(slug.length).toBeLessThanOrEqual(11);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("cleanDescription", () => {
  it("HTML etiketlerini ve varlıklarını düz metne çevirir", () => {
    expect(cleanDescription("Ilk satır<br>Ikinci <i>satır</i> &amp; &quot;alıntı&quot;")).toBe(
      'Ilk satır\nIkinci satır & "alıntı"',
    );
  });

  it("betik etiketlerini metin olarak bırakmaz", () => {
    const result = cleanDescription("Merhaba<script>alert(1)</script>dünya");
    expect(result?.includes("<script>")).toBe(false);
  });

  it("boş girdide null döner ve fazla boş satırı sadeleştirir", () => {
    expect(cleanDescription("   ")).toBeNull();
    expect(cleanDescription(null)).toBeNull();
    expect(cleanDescription("a<br><br><br><br>b")).toBe("a\n\nb");
  });

  it("sayısal varlıkları çözer", () => {
    expect(cleanDescription("It&#39;s &#65;")).toBe("It's A");
  });
});

describe("safeAniListImageUrl / isSafeYouTubeId", () => {
  it("yalnızca https AniList görsellerini kabul eder", () => {
    expect(safeAniListImageUrl("https://s4.anilist.co/file/a.jpg")).toBe("https://s4.anilist.co/file/a.jpg");
    expect(safeAniListImageUrl("http://s4.anilist.co/a.jpg")).toBeNull();
    expect(safeAniListImageUrl("https://evil.example/anilist.co.jpg")).toBeNull();
    expect(safeAniListImageUrl("https://notanilist.co/a.jpg")).toBeNull();
    expect(safeAniListImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeAniListImageUrl(null)).toBeNull();
  });

  it("YouTube kimliğini sıkı doğrular", () => {
    expect(isSafeYouTubeId("dQw4w9WgXcQ")).toBe(true);
    expect(isSafeYouTubeId('abc"><script>')).toBe(false);
    expect(isSafeYouTubeId("kısa")).toBe(false);
    expect(isSafeYouTubeId(null)).toBe(false);
  });
});
