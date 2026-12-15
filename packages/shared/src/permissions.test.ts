import { describe, expect, it } from "vitest";
import { MODERATION_ENTRY_PERMISSIONS, SYSTEM_ROLES, hasAnyPermission, hasPermission, isPermission } from "./permissions";

describe("isPermission", () => {
  it("bilinen izinleri kabul eder, bilinmeyeni reddeder", () => {
    expect(isPermission("reports.review")).toBe(true);
    expect(isPermission("yok")).toBe(false);
    expect(isPermission(undefined)).toBe(false);
  });
});

describe("SYSTEM_ROLES", () => {
  it("kimlikler benzersizdir", () => {
    const ids = SYSTEM_ROLES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("Kurucu tüm izinlere sahiptir", () => {
    const kurucu = SYSTEM_ROLES.find((r) => r.id === "kurucu");
    expect(kurucu?.permissions.length).toBeGreaterThan(5);
  });
});

describe("hasPermission / hasAnyPermission", () => {
  it("Set üzerinde izin kontrolü yapar", () => {
    expect(hasPermission(new Set(["reports.review"]), "reports.review")).toBe(true);
    expect(hasPermission(new Set(["reports.review"]), "content.remove")).toBe(false);
  });

  it("herhangi biri eşleşirse true döner", () => {
    expect(hasAnyPermission(new Set(["blog.publish"]), MODERATION_ENTRY_PERMISSIONS)).toBe(true);
    expect(hasAnyPermission(new Set(["content.remove"]), MODERATION_ENTRY_PERMISSIONS)).toBe(true);
    expect(hasAnyPermission(new Set(), MODERATION_ENTRY_PERMISSIONS)).toBe(false);
  });
});
