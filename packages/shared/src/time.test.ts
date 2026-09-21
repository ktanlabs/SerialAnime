import { describe, expect, it } from "vitest";
import { relativeTimeTr } from "./time";

const NOW = Date.parse("2026-09-20T12:00:00Z");

describe("relativeTimeTr", () => {
  it("kısa farkları Türkçe ifade eder", () => {
    expect(relativeTimeTr("2026-09-20T11:59:30Z", NOW)).toBe("az önce");
    expect(relativeTimeTr("2026-09-20T11:55:00Z", NOW)).toBe("5 dk önce");
    expect(relativeTimeTr("2026-09-20T09:00:00Z", NOW)).toBe("3 sa önce");
    expect(relativeTimeTr("2026-09-18T12:00:00Z", NOW)).toBe("2 gün önce");
  });

  it("bir haftadan eskiyi tarih olarak yazar", () => {
    expect(relativeTimeTr("2026-09-01T08:00:00Z", NOW)).toBe("1 Eyl 2026");
    expect(relativeTimeTr("2025-01-15T08:00:00Z", NOW)).toBe("15 Oca 2025");
  });

  it("gelecekteki ya da geçersiz zamanı güvenle işler", () => {
    expect(relativeTimeTr("2026-09-20T12:05:00Z", NOW)).toBe("az önce");
    expect(relativeTimeTr("bozuk", NOW)).toBe("");
  });
});
