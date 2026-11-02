import { describe, expect, it } from "vitest";
import { browseQueryString, hasBrowseFilters, parseBrowseFilters } from "./browse";

describe("parseBrowseFilters", () => {
  it("varsayılanları döndürür", () => {
    expect(parseBrowseFilters({}, 2026)).toEqual({ genre: null, season: null, year: null, format: null, sort: "popularity", page: 1 });
  });

  it("geçerli değerleri kabul eder", () => {
    const filters = parseBrowseFilters({ tur: "Sci-Fi", sezon: "FALL", yil: "2025", bicim: "TV", sirala: "score", sayfa: "3" }, 2026);
    expect(filters).toEqual({ genre: "Sci-Fi", season: "FALL", year: 2025, format: "TV", sort: "score", page: 3 });
  });

  it("izin listesinde olmayan ve bozuk değerleri yok sayar", () => {
    const filters = parseBrowseFilters({ tur: "'; drop table anime;--", sezon: "AUTUMN", yil: "1800", bicim: "XYZ", sirala: "random", sayfa: "-4" }, 2026);
    expect(filters).toEqual({ genre: null, season: null, year: null, format: null, sort: "popularity", page: 1 });
    expect(parseBrowseFilters({ yil: "2099" }, 2026).year).toBeNull();
    expect(parseBrowseFilters({ tur: "toString" }, 2026).genre).toBeNull();
  });

  it("dizi olarak gelen parametrede ilk değeri alır", () => {
    expect(parseBrowseFilters({ tur: ["Drama", "Comedy"] }, 2026).genre).toBe("Drama");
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
  });
});
