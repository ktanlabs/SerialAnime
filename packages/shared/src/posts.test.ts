import { describe, expect, it } from "vitest";
import { POST_MAX_LENGTH, applyOptimisticDelta, extractHashtags, validatePostBody } from "./posts";

describe("validatePostBody", () => {
  it("boşlukları kırpar ve fazla boş satırı sınırlar", () => {
    expect(validatePostBody("  Selam \r\n\r\n\r\n\r\n\r\ndünya  ")).toEqual({ ok: true, value: "Selam\n\n\ndünya" });
  });

  it("boş metni reddeder", () => {
    expect(validatePostBody("   \n\t")).toEqual({ ok: false, error: "empty" });
  });

  it("uzunluğu kod noktasıyla sayar", () => {
    expect(validatePostBody("a".repeat(POST_MAX_LENGTH)).ok).toBe(true);
    expect(validatePostBody("a".repeat(POST_MAX_LENGTH + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validatePostBody("😀".repeat(POST_MAX_LENGTH)).ok).toBe(true);
  });
});

describe("extractHashtags", () => {
  it("Türkçe karakterli etiketleri yakalar", () => {
    expect(extractHashtags("Bu bölüm harikaydı #ShingekiNoKyojin #ağlarım")).toEqual(["shingekinokyojin", "ağlarım"]);
  });

  it("e-posta ya da sayı işaretini etiket saymaz", () => {
    expect(extractHashtags("fiyat #1 numara değil")).toEqual([]);
  });

  it("tekrarları tekilleştirir", () => {
    expect(extractHashtags("#anime harika #anime çok iyi")).toEqual(["anime"]);
  });

  it("etiket yoksa boş dizi döner", () => {
    expect(extractHashtags("etiketsiz bir gönderi")).toEqual([]);
  });
});

describe("applyOptimisticDelta", () => {
  const base = { likeCount: 5, replyCount: 2, repostCount: 0 };

  it("aktifleşince artırır, pasifleşince azaltır", () => {
    expect(applyOptimisticDelta(base, "likeCount", false, true)).toEqual({ ...base, likeCount: 6 });
    expect(applyOptimisticDelta(base, "likeCount", true, false)).toEqual({ ...base, likeCount: 4 });
  });

  it("durum değişmediyse dokunmaz", () => {
    expect(applyOptimisticDelta(base, "likeCount", true, true)).toBe(base);
  });

  it("negatife düşürmez", () => {
    expect(applyOptimisticDelta({ ...base, likeCount: 0 }, "likeCount", true, false).likeCount).toBe(0);
  });
});
