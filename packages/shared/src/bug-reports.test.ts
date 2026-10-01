import { describe, expect, it } from "vitest";
import { BUG_DESCRIPTION_MAX, BUG_TITLE_MAX, validateBugReport } from "./bug-reports";

const valid = { title: "Bölüm sayfası açılmıyor", description: "Bölüm 4'e tıklayınca boş sayfa geliyor.", pageUrl: "/anime/x" };

describe("validateBugReport", () => {
  it("geçerli raporu kabul eder ve kırpar", () => {
    expect(validateBugReport({ ...valid, title: "  Bölüm sayfası açılmıyor  " })).toEqual({ ok: true, value: valid });
  });

  it("boş başlığı ve açıklamayı reddeder", () => {
    expect(validateBugReport({ ...valid, title: "  " })).toEqual({ ok: false, error: "title_required" });
    expect(validateBugReport({ ...valid, description: "" })).toEqual({ ok: false, error: "description_required" });
  });

  it("sınırları uygular", () => {
    expect(validateBugReport({ ...valid, title: "a".repeat(BUG_TITLE_MAX + 1) })).toEqual({ ok: false, error: "title_too_long" });
    expect(validateBugReport({ ...valid, description: "a".repeat(BUG_DESCRIPTION_MAX + 1) })).toEqual({ ok: false, error: "description_too_long" });
  });
});
