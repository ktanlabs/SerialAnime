import { describe, expect, it } from "vitest";
import { BROWSE_QUERY_MAX, browseQueryString, hasBrowseFilters, parseBrowseFilters } from "./browse";

describe("parseBrowseFilters", () => {
  it("varsayılanları döndürür", () => {
    expect(parseBrowseFilters({}, 2026)).toEqual({ q: null, genre: null, season: null, year: null, format: null, sort: "popularity", page: 1 });
  });

  it("geçerli değerleri kabul eder", () => {
    const filters = parseBrowseFilters({ q: "singeki", tur: "Sci-Fi", sezon: "FALL", yil: "2025", bicim: "TV", sirala: "score", sayfa: "3" }, 2026);
    expect(filters).toEqual({ q: "singeki", genre: "Sci-Fi", season: "FALL", year: 2025, format: "TV", sort: "score", page: 3 });
  });

  it("izin listesinde olmayan ve bozuk değerleri yok sayar", () => {
    const filters = parseBrowseFilters({ tur: "'; drop table anime;--", sezon: "AUTUMN", yil: "1800", bicim: "XYZ", sirala: "random", sayfa: "-4" }, 2026);
    expect(filters).toEqual({ q: null, genre: null, season: null, year: null, format: null, sort: "popularity", page: 1 });
    expect(parseBrowseFilters({ yil: "2099" }, 2026).year).toBeNull();
    expect(parseBrowseFilters({ tur: "toString" }, 2026).genre).toBeNull();
  });

  it("dizi olarak gelen parametrede ilk değeri alır", () => {
    expect(parseBrowseFilters({ tur: ["Drama", "Comedy"] }, 2026).genre).toBe("Drama");
  });

  it("başlık aramasını boşluklarından arındırır, boşu null yapar", () => {
    expect(parseBrowseFilters({ q: "  ölüm   defteri " }, 2026).q).toBe("ölüm defteri");
    expect(parseBrowseFilters({ q: "   " }, 2026).q).toBeNull();
    expect(parseBrowseFilters({ q: "" }, 2026).q).toBeNull();
  });

  it("başlık aramasını üst sınırda kırpar", () => {
    const long = "a".repeat(BROWSE_QUERY_MAX + 20);
    expect(parseBrowseFilters({ q: long }, 2026).q).toHaveLength(BROWSE_QUERY_MAX);
  });
});

describe("browseQueryString", () => {
  it("varsayılanları yazmaz, sayfayı ezebilir", () => {
    const filters = parseBrowseFilters({ tur: "Comedy", sayfa: "2" }, 2026);
    expect(browseQueryString(filters)).toBe("?tur=Comedy&sayfa=2");
    expect(browseQueryString(filters, 1)).toBe("?tur=Comedy");
    expect(browseQueryString(parseBrowseFilters({}, 2026))).toBe("");
  });

  it("süzgeç var mı bilgisini verir", () => {
    expect(hasBrowseFilters(parseBrowseFilters({}, 2026))).toBe(false);
    expect(hasBrowseFilters(parseBrowseFilters({ yil: "2024" }, 2026))).toBe(true);
    // Arama da bir süzgeçtir: sonuç sayfası dizine girmez.
    expect(hasBrowseFilters(parseBrowseFilters({ q: "naruto" }, 2026))).toBe(true);
  });

  it("aramayı adres sorgusuna yazar ve Türkçe harfleri kodlar", () => {
    const filters = parseBrowseFilters({ q: "şingeki no", tur: "Action" }, 2026);
    expect(browseQueryString(filters)).toBe("?q=%C5%9Fingeki+no&tur=Action");
    expect(browseQueryString(filters, 1)).toBe("?q=%C5%9Fingeki+no&tur=Action");
  });

  it("arama süzgeci kaldırılınca adres yalnızca diğer süzgeçleri taşır", () => {
    const filters = parseBrowseFilters({ q: "naruto", tur: "Action" }, 2026);
    expect(browseQueryString({ ...filters, q: null })).toBe("?tur=Action");
  });
});
