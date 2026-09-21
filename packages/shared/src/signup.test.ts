import { describe, expect, it } from "vitest";
import { validateBirthStep, validateEmail } from "./signup";

const NOW = new Date("2026-09-20T10:00:00Z");

describe("validateEmail", () => {
  it("küçük harfe çevirip kırpar", () => {
    expect(validateEmail("  Ali@Example.COM ")).toEqual({ ok: true, value: "ali@example.com" });
  });

  it("boş ve geçersiz adresleri reddeder", () => {
    expect(validateEmail("   ")).toEqual({ ok: false, error: "empty" });
    expect(validateEmail("ali@")).toEqual({ ok: false, error: "invalid" });
    expect(validateEmail("ali example@x.com")).toEqual({ ok: false, error: "invalid" });
    expect(validateEmail(`${"a".repeat(250)}@x.com`)).toEqual({ ok: false, error: "too_long" });
  });
});

describe("validateBirthStep", () => {
  it("13 yaş altını engeller", () => {
    expect(validateBirthStep("2014-01-01", NOW)).toEqual({ ok: false, error: "under_min_age" });
  });

  it("13 yaşını dolduranı teen olarak kabul eder", () => {
    expect(validateBirthStep("2013-09-20", NOW)).toEqual({
      ok: true,
      value: { birthDate: "2013-09-20", ageBracket: "teen" },
    });
  });

  it("yetişkini adult olarak işaretler", () => {
    expect(validateBirthStep("1998-05-10", NOW)).toEqual({
      ok: true,
      value: { birthDate: "1998-05-10", ageBracket: "adult" },
    });
  });

  it("geçersiz tarih hatasını iletir", () => {
    expect(validateBirthStep("2099-01-01", NOW)).toEqual({ ok: false, error: "future" });
  });
});
