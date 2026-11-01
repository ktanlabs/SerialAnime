import { describe, expect, it } from "vitest";
import { validateDmcaForm, type DmcaFormInput } from "./dmca";

const valid: DmcaFormInput = {
  complainantName: "Ayşe Yılmaz",
  complainantEmail: "ayse@example.com",
  copyrightedWork: "X animesinin Y stüdyosuna ait 4. bölümü",
  infringingLocation: "https://serialanime.example/anime/x/bolum/4",
  goodFaithStatement: true,
  accuracyStatement: true,
  signature: "Ayşe Yılmaz",
};

describe("validateDmcaForm", () => {
  it("eksiksiz formu kabul eder ve alanları kırpar", () => {
    const result = validateDmcaForm({ ...valid, complainantName: "  Ayşe Yılmaz  " });
    expect(result).toEqual({ ok: true, value: valid });
  });

  it("gerekli metin alanlarını zorunlu kılar", () => {
    expect(validateDmcaForm({ ...valid, complainantName: "  " })).toEqual({ ok: false, error: "complainant_name_required" });
    expect(validateDmcaForm({ ...valid, copyrightedWork: "" })).toEqual({ ok: false, error: "copyrighted_work_required" });
    expect(validateDmcaForm({ ...valid, infringingLocation: "" })).toEqual({ ok: false, error: "infringing_location_required" });
    expect(validateDmcaForm({ ...valid, signature: "" })).toEqual({ ok: false, error: "signature_required" });
  });

  it("geçersiz e-postayı reddeder", () => {
    expect(validateDmcaForm({ ...valid, complainantEmail: "gecersiz" })).toEqual({ ok: false, error: "complainant_email_invalid" });
  });

  it("iyi niyet ve doğruluk beyanlarını zorunlu kılar", () => {
    expect(validateDmcaForm({ ...valid, goodFaithStatement: false })).toEqual({ ok: false, error: "good_faith_required" });
    expect(validateDmcaForm({ ...valid, accuracyStatement: false })).toEqual({ ok: false, error: "accuracy_required" });
  });

  it("aşırı uzun metni reddeder", () => {
    expect(validateDmcaForm({ ...valid, copyrightedWork: "a".repeat(4001) })).toEqual({ ok: false, error: "copyrighted_work_too_long" });
  });
});
