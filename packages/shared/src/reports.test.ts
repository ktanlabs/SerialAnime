import { describe, expect, it } from "vitest";
import { REPORT_NOTE_MAX, isReportReason, isReportTargetType, nextStatusFor, validateReportNote } from "./reports";

describe("isReportReason / isReportTargetType", () => {
  it("bilinen değerleri kabul eder", () => {
    expect(isReportReason("spam")).toBe(true);
    expect(isReportReason("yok")).toBe(false);
    expect(isReportTargetType("post")).toBe(true);
    expect(isReportTargetType("video")).toBe(false);
  });
});

describe("validateReportNote", () => {
  it("boş notu null yapar", () => {
    expect(validateReportNote("   ")).toEqual({ ok: true, value: null });
  });

  it("sınırı aşan notu reddeder", () => {
    expect(validateReportNote("a".repeat(REPORT_NOTE_MAX + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validateReportNote("a".repeat(REPORT_NOTE_MAX)).ok).toBe(true);
  });
});

describe("nextStatusFor", () => {
  it("eylemi doğru duruma eşler", () => {
    expect(nextStatusFor("dismiss")).toBe("dismissed");
    expect(nextStatusFor("remove_content")).toBe("actioned");
  });
});
