import { describe, expect, it } from "vitest";
import {
  appealMessageError,
  enforcementFromSanctions,
  isAppealableSanction,
  isSanctionActive,
  isSanctionAppealStatus,
  type SanctionRecord,
} from "./sanctions";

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

describe("ban itirazı kuralları", () => {
  it("yalnızca hesap erişimini kapatan yaptırımlara itiraz edilir", () => {
    expect(isAppealableSanction("temp_ban")).toBe(true);
    expect(isAppealableSanction("perma_ban")).toBe(true);
    expect(isAppealableSanction("warn")).toBe(false);
    expect(isAppealableSanction("mute")).toBe(false);
    expect(isAppealableSanction("chat_ban")).toBe(false);
  });

  it("itiraz metni 10–1000 karakter olmalı", () => {
    expect(appealMessageError("kısa")).toBe("invalid_message");
    expect(appealMessageError("   kısa   ")).toBe("invalid_message");
    expect(appealMessageError(123)).toBe("invalid_message");
    expect(appealMessageError(null)).toBe("invalid_message");
    expect(appealMessageError("Bu ban hatalıydı, lütfen inceleyin.")).toBeNull();
    expect(appealMessageError("a".repeat(1001))).toBe("invalid_message");
    expect(appealMessageError("a".repeat(1000))).toBeNull();
  });

  it("yalnızca bilinen itiraz durumlarını kabul eder", () => {
    expect(isSanctionAppealStatus("pending")).toBe(true);
    expect(isSanctionAppealStatus("approved")).toBe(true);
    expect(isSanctionAppealStatus("rejected")).toBe(true);
    expect(isSanctionAppealStatus("other")).toBe(false);
    expect(isSanctionAppealStatus(null)).toBe(false);
  });
});
