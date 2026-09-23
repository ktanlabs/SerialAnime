import { describe, expect, it } from "vitest";
import {
  canSendDirectMessage,
  canViewProfilePosts,
  extractMentions,
  followStateFor,
  planFollowAction,
  type ProfilePrivacy,
  type ViewerRelation,
} from "./social";

const relation = (overrides: Partial<ViewerRelation> = {}): ViewerRelation => ({
  viewerId: "viewer",
  targetId: "target",
  edge: "none",
  blockedByTarget: false,
  blockedTarget: false,
  ...overrides,
});

describe("followStateFor", () => {
  it("kendi profilini 'self' sayar", () => {
    expect(followStateFor(relation({ viewerId: "target", targetId: "target" }))).toBe("self");
  });

  it("takip ve istek durumlarını ayırt eder", () => {
    expect(followStateFor(relation({ edge: "following" }))).toBe("following");
    expect(followStateFor(relation({ edge: "requested" }))).toBe("requested");
    expect(followStateFor(relation({ edge: "none" }))).toBe("not_following");
  });
});

describe("canViewProfilePosts", () => {
  const publicProfile: ProfilePrivacy = { userId: "target", isPrivate: false };
  const privateProfile: ProfilePrivacy = { userId: "target", isPrivate: true };

  it("herkese açık hesabı anonim dahil herkes görür", () => {
    expect(canViewProfilePosts(publicProfile, null)).toBe(true);
    expect(canViewProfilePosts(publicProfile, relation({ edge: "none" }))).toBe(true);
  });

  it("gizli hesabı yalnızca sahibi ve onaylı takipçi görür", () => {
    expect(canViewProfilePosts(privateProfile, null)).toBe(false);
    expect(canViewProfilePosts(privateProfile, relation({ edge: "none" }))).toBe(false);
    expect(canViewProfilePosts(privateProfile, relation({ edge: "requested" }))).toBe(false);
    expect(canViewProfilePosts(privateProfile, relation({ edge: "following" }))).toBe(true);
    expect(canViewProfilePosts(privateProfile, relation({ viewerId: "target", edge: "none" }))).toBe(true);
  });

  it("engel varsa herkese açık olsa bile göstermez", () => {
    expect(canViewProfilePosts(publicProfile, relation({ blockedByTarget: true }))).toBe(false);
    expect(canViewProfilePosts(publicProfile, relation({ blockedTarget: true }))).toBe(false);
  });
});

describe("planFollowAction", () => {
  const publicProfile: ProfilePrivacy = { userId: "target", isPrivate: false };
  const privateProfile: ProfilePrivacy = { userId: "target", isPrivate: true };

  it("herkese açık hesapta doğrudan takip planlar", () => {
    expect(planFollowAction(publicProfile, relation())).toEqual({ ok: true, value: { action: "follow" } });
  });

  it("gizli hesapta istek planlar", () => {
    expect(planFollowAction(privateProfile, relation())).toEqual({ ok: true, value: { action: "request" } });
  });

  it("kendini, engeli ve tekrarı reddeder", () => {
    expect(planFollowAction(publicProfile, relation({ viewerId: "target" }))).toEqual({ ok: false, error: "self" });
    expect(planFollowAction(publicProfile, relation({ blockedByTarget: true }))).toEqual({ ok: false, error: "blocked" });
    expect(planFollowAction(publicProfile, relation({ edge: "following" }))).toEqual({
      ok: false,
      error: "already_following",
    });
    expect(planFollowAction(privateProfile, relation({ edge: "requested" }))).toEqual({
      ok: false,
      error: "already_requested",
    });
  });

  it("oturumsuz izleyiciyi reddeder", () => {
    expect(planFollowAction(publicProfile, relation({ viewerId: null }))).toEqual({ ok: false, error: "not_found" });
  });
});

describe("canSendDirectMessage", () => {
  it("karşılıklı olmasa da takip eden her zaman yazabilir", () => {
    expect(
      canSendDirectMessage({
        recipientIsPrivate: true,
        senderFollowsRecipient: true,
        recipientBlockedSender: false,
        senderBlockedRecipient: false,
      }),
    ).toBe("allowed");
  });

  it("gizli hesaba takip etmeden mesaj engellenir", () => {
    expect(
      canSendDirectMessage({
        recipientIsPrivate: true,
        senderFollowsRecipient: false,
        recipientBlockedSender: false,
        senderBlockedRecipient: false,
      }),
    ).toBe("blocked");
  });

  it("herkese açık hesaba takip etmeden mesaj istek olarak gider", () => {
    expect(
      canSendDirectMessage({
        recipientIsPrivate: false,
        senderFollowsRecipient: false,
        recipientBlockedSender: false,
        senderBlockedRecipient: false,
      }),
    ).toBe("as_request");
  });

  it("herhangi bir yönde engel varsa engellenir", () => {
    expect(
      canSendDirectMessage({
        recipientIsPrivate: false,
        senderFollowsRecipient: true,
        recipientBlockedSender: true,
        senderBlockedRecipient: false,
      }),
    ).toBe("blocked");
    expect(
      canSendDirectMessage({
        recipientIsPrivate: false,
        senderFollowsRecipient: true,
        recipientBlockedSender: false,
        senderBlockedRecipient: true,
      }),
    ).toBe("blocked");
  });
});

describe("extractMentions", () => {
  it("bahsetmeleri küçük harfe çevirip yakalar", () => {
    expect(extractMentions("Selam @Ayse ve @mehmet_42!")).toEqual(["ayse", "mehmet_42"]);
  });

  it("e-posta gibi görünenleri bahsetme saymaz", () => {
    expect(extractMentions("bana ali@example.com adresinden yaz")).toEqual([]);
  });

  it("tekrarları tekilleştirir ve geçersiz uzunluğu eler", () => {
    expect(extractMentions("@ab @abc @abc çok kısa: @xy")).toEqual(["abc"]);
  });

  it("bahsetme yoksa boş dizi döner", () => {
    expect(extractMentions("merhaba dünya")).toEqual([]);
  });
});
