import { describe, expect, it } from "vitest";
import { normalizeUsername, validateUsername } from "./username";

describe("validateUsername", () => {
  it("geçerli adı küçük harfe çevirerek kabul eder", () => {
    expect(validateUsername("  Naruto_Fan ")).toEqual({ ok: true, value: "naruto_fan" });
    expect(normalizeUsername(" ABC ")).toBe("abc");
  });

  it("uzunluk sınırlarını uygular", () => {
    expect(validateUsername("ab")).toEqual({ ok: false, error: "too_short" });
    expect(validateUsername("a".repeat(21))).toEqual({ ok: false, error: "too_long" });
    expect(validateUsername("a".repeat(20)).ok).toBe(true);
  });

  it("izinsiz karakterleri reddeder", () => {
    expect(validateUsername("ali veli")).toEqual({ ok: false, error: "invalid_chars" });
    expect(validateUsername("şeker")).toEqual({ ok: false, error: "invalid_chars" });
    expect(validateUsername("ali.veli")).toEqual({ ok: false, error: "invalid_chars" });
  });

  it("kenar ve tekrar kurallarını uygular", () => {
    expect(validateUsername("_ali")).toEqual({ ok: false, error: "bad_edges" });
    expect(validateUsername("ali_")).toEqual({ ok: false, error: "bad_edges" });
    expect(validateUsername("a__li")).toEqual({ ok: false, error: "double_underscore" });
    expect(validateUsername("12345")).toEqual({ ok: false, error: "no_letter" });
  });

  it("ayrılmış adları reddeder", () => {
    expect(validateUsername("Admin")).toEqual({ ok: false, error: "reserved" });
    expect(validateUsername("serialanime")).toEqual({ ok: false, error: "reserved" });
    expect(validateUsername("moderator")).toEqual({ ok: false, error: "reserved" });
  });
});
