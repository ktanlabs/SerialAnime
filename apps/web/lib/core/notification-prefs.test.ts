import { describe, expect, it } from "vitest";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_TYPES,
  mutedNotificationTypes,
} from "./notification-prefs";

describe("mutedNotificationTypes", () => {
  it("hiçbir kategori kapatılmadıysa boş döner", () => {
    expect(mutedNotificationTypes(DEFAULT_NOTIFICATION_PREFERENCES)).toEqual([]);
  });

  it("kapatılan kategorinin tüm türlerini listeler", () => {
    const muted = mutedNotificationTypes({ ...DEFAULT_NOTIFICATION_PREFERENCES, follows: false });
    expect(muted.sort()).toEqual(["follow", "follow_accept", "follow_request"]);
  });

  it("bir tür yalnızca tek kategoriye bağlı (çift susturma şaşırtmaz)", () => {
    const types = NOTIFICATION_CATEGORIES.flatMap((category) => [...NOTIFICATION_CATEGORY_TYPES[category]]);
    expect(new Set(types).size).toBe(types.length);
  });

  it("tüm kategoriler kapalıyken her kategori türü susturulur", () => {
    const allOff = Object.fromEntries(NOTIFICATION_CATEGORIES.map((category) => [category, false])) as Record<
      (typeof NOTIFICATION_CATEGORIES)[number],
      boolean
    >;
    const muted = mutedNotificationTypes(allOff);
    expect(muted).toHaveLength(
      NOTIFICATION_CATEGORIES.reduce((total, category) => total + NOTIFICATION_CATEGORY_TYPES[category].length, 0),
    );
  });
});
