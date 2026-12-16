import { describe, expect, it } from "vitest";
import { checkPasswordPolicy, estimatePasswordStrength } from "./password";

describe("checkPasswordPolicy", () => {
  it("kısa ve uzun şifreleri reddeder", () => {
    expect(checkPasswordPolicy("abc")).toEqual({ ok: false, error: "too_short" });
    expect(checkPasswordPolicy("abcd").ok).toBe(true);
    expect(checkPasswordPolicy("a".repeat(129))).toEqual({ ok: false, error: "too_long" });
  });

  it("yaygın şifreleri ve basit varyasyonlarını reddeder", () => {
    expect(checkPasswordPolicy("1234567890")).toEqual({ ok: false, error: "too_common" });
    expect(checkPasswordPolicy("Password123!")).toEqual({ ok: false, error: "too_common" });
    expect(checkPasswordPolicy("Naruto2024!!!")).toEqual({ ok: false, error: "too_common" });
  });

  it("tekrarlı kalıpları reddeder", () => {
    expect(checkPasswordPolicy("aaaaaaaaaaaa")).toEqual({ ok: false, error: "repetitive" });
    expect(checkPasswordPolicy("abcabcabcabc")).toEqual({ ok: false, error: "repetitive" });
  });

  it("kimlik bilgisi içeren şifreyi reddeder", () => {
    const result = checkPasswordPolicy("mert_kaya-Yildiz42", { username: "mert_kaya" });
    expect(result).toEqual({ ok: false, error: "contains_identity" });
    expect(checkPasswordPolicy("zeynep.arslan99!", { email: "zeynep.arslan99@example.com" }).ok).toBe(false);
  });

  it("uzun ve özgün şifreyi kabul eder", () => {
    expect(checkPasswordPolicy("mavi-kedi-yağmurda-şarkı-söyler").ok).toBe(true);
  });
});

describe("estimatePasswordStrength", () => {
  it("politikaya takılan şifre 0 puan alır", () => {
    expect(estimatePasswordStrength("Password123!")).toBe(0);
    expect(estimatePasswordStrength("")).toBe(0);
  });

  it("uzun ve çeşitli şifre kısa olandan daha güçlüdür", () => {
    const weak = estimatePasswordStrength("kedi4242ab");
    const strong = estimatePasswordStrength("mavi-kedi-yağmurda-şarkı-söyler-42");
    expect(strong).toBeGreaterThan(weak);
    expect(strong).toBeGreaterThan(2);
  });

  it("ardışık diziler puanı düşürür", () => {
    const plain = estimatePasswordStrength("kzrtmvnqplwx");
    const sequential = estimatePasswordStrength("abcdefghijkl");
    expect(sequential).toBeLessThanOrEqual(plain);
  });
});
