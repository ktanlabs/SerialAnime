import { describe, expect, it } from "vitest";

import { FOLD_FROM, FOLD_MAP, FOLD_TO, escapeLikeText, foldSearchText, likePattern } from "./search-fold";

describe("foldSearchText", () => {
  it("büyük/küçük harf korunarak Türkçe harfleri ASCII karşılığına çevirir", () => {
    expect(foldSearchText("Şingeki no Kyojin")).toBe("Singeki no Kyojin");
    expect(foldSearchText("Çalıkuşu")).toBe("Calikusu");
    expect(foldSearchText("Ölüm Defteri")).toBe("Olum Defteri");
    expect(foldSearchText("Ğ")).toBe("G");
  });

  it("ASCII metne dokunmaz", () => {
    expect(foldSearchText("Kimi no Na wa")).toBe("Kimi no Na wa");
    expect(foldSearchText("")).toBe("");
  });

  it("Türkçe İ/I sorununu kapatır: İstanbul ile istanbul aynı arama biçimine iner", () => {
    // `ilike` harf durumunu eşitler; geriye yalnızca İ → I dönüşümü kalır.
    expect(foldSearchText("İstanbul")).toBe("Istanbul");
    expect(foldSearchText("istanbul")).toBe("istanbul");
  });

  it("uzunluk değiştirmez (translate için karakter bazlı eşleme)", () => {
    for (const text of ["Şingeki", "İ", "âîû", "Ölüm Defteri 2"]) {
      expect([...foldSearchText(text)]).toHaveLength([...text].length);
    }
  });
});

describe("FOLD tabloları", () => {
  it("kaynak ve hedef dizeler aynı uzunlukta ve aynı sırada", () => {
    expect(FOLD_FROM).toHaveLength(FOLD_TO.length);
    expect(FOLD_FROM).toHaveLength(Object.keys(FOLD_MAP).length);
    expect([...FOLD_TO]).toEqual(Object.values(FOLD_MAP));
    // Aynı harf iki kez eşlenmemeli: `translate` ilk eşleşmeyi kullanır.
    expect(new Set(FOLD_FROM).size).toBe(FOLD_FROM.length);
  });
});

describe("likePattern", () => {
  it("% ve _ jokerlerini kaçırır", () => {
    expect(likePattern("100%")).toBe("%100\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
  });

  it("ters bölüyü kaçırır", () => {
    expect(likePattern("a\\b")).toBe("%a\\\\b%");
  });

  it("normal başlığı olduğu gibi sarar", () => {
    expect(likePattern("Singeki")).toBe("%Singeki%");
    expect(escapeLikeText("düz metin")).toBe("düz metin");
  });
});
