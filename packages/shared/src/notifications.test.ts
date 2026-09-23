import { describe, expect, it } from "vitest";
import { groupNotifications, summarizeActors, type NotificationRow } from "./notifications";

const actor = (id: string, username: string) => ({ id, username });

const row = (over: Partial<NotificationRow>): NotificationRow => ({
  id: over.id ?? "id",
  type: over.type ?? "like",
  actor: over.actor ?? null,
  targetType: over.targetType ?? "post",
  targetId: over.targetId ?? "p1",
  createdAt: over.createdAt ?? "2026-09-20T12:00:00Z",
  readAt: over.readAt ?? null,
});

describe("groupNotifications", () => {
  it("aynı gönderiye gelen ardışık beğenileri birleştirir", () => {
    const rows = [
      row({ id: "3", actor: actor("c", "ceren"), createdAt: "2026-09-20T12:10:00Z" }),
      row({ id: "2", actor: actor("b", "burak"), createdAt: "2026-09-20T12:05:00Z" }),
      row({ id: "1", actor: actor("a", "ahmet"), createdAt: "2026-09-20T12:00:00Z" }),
    ];
    const groups = groupNotifications(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.actors.map((a) => a.username)).toEqual(["ceren", "burak", "ahmet"]);
  });

  it("üçten fazla kişiyi extraActorCount'a yazar", () => {
    const rows = ["e", "d", "c", "b", "a"].map((id, i) =>
      row({ id, actor: actor(id, id), createdAt: `2026-09-20T12:0${i}:00Z` }),
    );
    const [group] = groupNotifications(rows);
    expect(group?.actors).toHaveLength(3);
    expect(group?.extraActorCount).toBe(2);
  });

  it("farklı gönderiye gelen beğeniyi ayrı grupta tutar", () => {
    const rows = [row({ id: "1", targetId: "p1" }), row({ id: "2", targetId: "p2" })];
    expect(groupNotifications(rows)).toHaveLength(2);
  });

  it("yanıt ve bahsetmeyi asla birleştirmez", () => {
    const rows = [
      row({ id: "1", type: "reply", actor: actor("a", "ahmet") }),
      row({ id: "2", type: "reply", actor: actor("a", "ahmet") }),
    ];
    expect(groupNotifications(rows)).toHaveLength(2);
  });

  it("pencere dışına taşan aynı türü ayrı gruplar", () => {
    const rows = [
      row({ id: "1", createdAt: "2026-09-22T00:00:00Z" }),
      row({ id: "2", createdAt: "2026-09-20T12:00:00Z" }),
    ];
    expect(groupNotifications(rows)).toHaveLength(2);
  });

  it("gruptaki herhangi biri okunmamışsa grup okunmamış sayılır", () => {
    const rows = [
      row({ id: "1", readAt: "2026-09-20T12:00:00Z" }),
      row({ id: "2", readAt: null }),
    ];
    expect(groupNotifications(rows)[0]?.read).toBe(false);
  });
});

describe("summarizeActors", () => {
  it("tek, iki ve çoklu kişi için Türkçe özet üretir", () => {
    expect(summarizeActors({ actors: [actor("a", "ahmet")], extraActorCount: 0 })).toBe("ahmet");
    expect(summarizeActors({ actors: [actor("a", "ahmet"), actor("b", "zeynep")], extraActorCount: 0 })).toBe(
      "ahmet ve zeynep",
    );
    expect(
      summarizeActors({
        actors: [actor("a", "ahmet"), actor("b", "zeynep"), actor("c", "can")],
        extraActorCount: 2,
      }),
    ).toBe("ahmet, zeynep, can ve 2 kişi daha");
  });

  it("aktör yoksa boş döner", () => {
    expect(summarizeActors({ actors: [], extraActorCount: 0 })).toBe("");
  });
});
