import { describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  ACCOUNT_DELETION_GRACE_MS,
  deletionDeadline,
  deletionRemaining,
} from "./account-lifecycle";

describe("account deletion lifecycle", () => {
  it("adds the grace period to the request time", () => {
    const requested = "2026-12-01T10:00:00.000Z";
    const deadline = deletionDeadline(requested);
    expect(deadline?.toISOString()).toBe("2026-12-15T10:00:00.000Z");
    expect(deadline!.getTime() - Date.parse(requested)).toBe(ACCOUNT_DELETION_GRACE_MS);
    expect(ACCOUNT_DELETION_GRACE_DAYS).toBe(14);
  });

  it("returns null for invalid input", () => {
    expect(deletionDeadline(null)).toBeNull();
    expect(deletionDeadline("not-a-date")).toBeNull();
  });

  it("splits the remaining time into days, hours and minutes", () => {
    const requested = new Date("2026-12-01T10:00:00.000Z");
    const now = new Date("2026-12-10T13:30:30.000Z"); // 4 gün 20 saat 29 dakika kaldı
    const remaining = deletionRemaining(requested, now);
    expect(remaining.expired).toBe(false);
    expect(remaining.days).toBe(4);
    expect(remaining.hours).toBe(20);
    expect(remaining.minutes).toBe(29);
  });

  it("marks the account as expired once the deadline passes", () => {
    const requested = new Date("2026-12-01T10:00:00.000Z");
    const remaining = deletionRemaining(requested, new Date("2026-12-15T10:00:01.000Z"));
    expect(remaining.expired).toBe(true);
    expect(remaining.totalMs).toBe(0);
    expect(remaining.days).toBe(0);
  });
});
