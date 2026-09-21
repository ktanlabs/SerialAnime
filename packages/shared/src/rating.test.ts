import { describe, expect, it } from "vitest";
import { averageStars, formatStars, halfStepsToStars, nextRatingOnTap, validateRating } from "./rating";

describe("validateRating", () => {
  it("yarım yıldız adımlarını yarım adım tamsayısına çevirir", () => {
    expect(validateRating(0.5)).toEqual({ ok: true, value: 1 });
    expect(validateRating(3.5)).toEqual({ ok: true, value: 7 });
    expect(validateRating(5)).toEqual({ ok: true, value: 10 });
  });

  it("aralık dışını, adım dışını ve sayı olmayanı reddeder", () => {
    expect(validateRating(0)).toEqual({ ok: false, error: "out_of_range" });
    expect(validateRating(5.5)).toEqual({ ok: false, error: "out_of_range" });
    expect(validateRating(3.3)).toEqual({ ok: false, error: "not_half_step" });
    expect(validateRating("4")).toEqual({ ok: false, error: "not_number" });
    expect(validateRating(Number.NaN)).toEqual({ ok: false, error: "not_number" });
    expect(validateRating(Number.POSITIVE_INFINITY)).toEqual({ ok: false, error: "not_number" });
  });
});

describe("biçim ve ortalama", () => {
  it("Türkçe virgüllü biçim üretir", () => {
    expect(formatStars(7)).toBe("3,5");
    expect(formatStars(8)).toBe("4");
    expect(halfStepsToStars(1)).toBe(0.5);
  });

  it("ortalamayı bir ondalığa yuvarlar, oy yoksa null döner", () => {
    expect(averageStars(0, 0)).toBeNull();
    expect(averageStars(9 + 10 + 8, 3)).toBe(4.5);
    expect(averageStars(7, 1)).toBe(3.5);
  });
});

describe("nextRatingOnTap", () => {
  it("yeni yıldız tam puan verir", () => {
    expect(nextRatingOnTap(null, 4)).toBe(8);
    expect(nextRatingOnTap(6, 4)).toBe(8);
  });

  it("aynı yıldıza tekrar dokunmak yarıma, bir daha dokunmak kaldırmaya götürür", () => {
    expect(nextRatingOnTap(8, 4)).toBe(7);
    expect(nextRatingOnTap(7, 4)).toBeNull();
  });

  it("ilk yıldızdan 0,5 verilebilir", () => {
    expect(nextRatingOnTap(2, 1)).toBe(1);
    expect(nextRatingOnTap(1, 1)).toBeNull();
  });
});
