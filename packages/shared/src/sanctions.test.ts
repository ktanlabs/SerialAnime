import { describe, expect, it } from "vitest";
import { enforcementFromSanctions, isSanctionActive, type SanctionRecord } from "./sanctions";

const NOW = new Date("2026-09-20T12:00:00Z");
const rec = (over: Partial<SanctionRecord>): SanctionRecord => ({
  type: "mute",
  issuedAt: "2026-09-19T00:00:00Z",
  expiresAt: null,
  revokedAt: null,
  ...over,
});

describe("isSanctionActive", () => {
  it("süresiz yaptırım her zaman aktiftir", () => {
    expect(isSanctionActive(rec({}), NOW)).toBe(true);
  });

  it("süresi dolmuş yaptırım aktif değildir", () => {
    expect(isSanctionActive(rec({ expiresAt: "2026-09-19T12:00:00Z" }), NOW)).toBe(false);
    expect(isSanctionActive(rec({ expiresAt: "2026-09-21T00:00:00Z" }), NOW)).toBe(true);
  });

  it("kaldırılmış yaptırım süresi dolmamış olsa bile aktif değildir", () => {
    expect(isSanctionActive(rec({ expiresAt: "2026-09-21T00:00:00Z", revokedAt: "2026-09-20T00:00:00Z" }), NOW)).toBe(false);
  });
});

describe("enforcementFromSanctions", () => {
  it("uyarı hiçbir şeyi kısıtlamaz", () => {
    expect(enforcementFromSanctions([rec({ type: "warn" })], NOW)).toEqual({ muted: false, chatBanned: false, banned: false });
  });

  it("susturma ve yasaklamayı doğru işaretler", () => {
    expect(enforcementFromSanctions([rec({ type: "mute" })], NOW)).toEqual({ muted: true, chatBanned: true, banned: false });
    expect(enforcementFromSanctions([rec({ type: "chat_ban" })], NOW)).toEqual({ muted: false, chatBanned: true, banned: false });
    expect(enforcementFromSanctions([rec({ type: "perma_ban" })], NOW)).toEqual({ muted: false, chatBanned: false, banned: true });
    expect(enforcementFromSanctions([rec({ type: "temp_ban" })], NOW)).toEqual({ muted: false, chatBanned: false, banned: true });
  });

  it("süresi dolmuş yaptırımı yok sayar", () => {
    expect(enforcementFromSanctions([rec({ type: "temp_ban", expiresAt: "2026-09-01T00:00:00Z" })], NOW)).toEqual({
      muted: false,
      chatBanned: false,
      banned: false,
    });
  });

  it("birden fazla yaptırımı birleştirir", () => {
    expect(enforcementFromSanctions([rec({ type: "mute" }), rec({ type: "perma_ban" })], NOW)).toEqual({
      muted: true,
      chatBanned: true,
      banned: true,
    });
  });
});
