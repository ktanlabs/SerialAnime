import { fail, ok, type Result } from "./result";

/**
 * Sosyal graf kuralları (Modül 6). Tek karar noktası burasıdır; API uç noktaları ve arayüz
 * bu fonksiyonlardan geçmeden erişim kararı vermez.
 */

export interface ProfilePrivacy {
  userId: string;
  isPrivate: boolean;
}

export type FollowState = "self" | "following" | "requested" | "not_following";
export type FollowEdgeState = "none" | "following" | "requested";

/** Bir profili görüntüleyen kişinin o profille ilişkisi (engel hariç — engel ayrı, daha üst bir kapıdır). */
export interface ViewerRelation {
  viewerId: string | null;
  targetId: string;
  edge: FollowEdgeState;
  blockedByTarget: boolean;
  blockedTarget: boolean;
}

export function followStateFor(relation: ViewerRelation): FollowState {
  if (relation.viewerId === relation.targetId) return "self";
  if (relation.edge === "following") return "following";
  if (relation.edge === "requested") return "requested";
  return "not_following";
}

/**
 * Gönderileri görebilir mi? Engellenen taraf hiçbir zaman göremez. Herkese açık hesapta herkes
 * görür (giriş yapmamış dahil). Gizli hesapta yalnızca ONAYLANMIŞ takipçi ve hesap sahibi görür.
 */
export function canViewProfilePosts(privacy: ProfilePrivacy, relation: ViewerRelation | null): boolean {
  if (relation?.blockedByTarget || relation?.blockedTarget) return false;
  if (!privacy.isPrivate) return true;
  if (!relation) return false;
  return relation.viewerId === privacy.userId || relation.edge === "following";
}

export type FollowActionError = "self" | "blocked" | "already_following" | "already_requested" | "not_found";

/** Takip et / istek gönder butonuna basılınca sunucuda yapılacak eylem. */
export function planFollowAction(
  privacy: ProfilePrivacy,
  relation: ViewerRelation,
): Result<{ action: "follow" | "request" }, FollowActionError> {
  if (relation.viewerId === null) return fail("not_found");
  if (relation.viewerId === privacy.userId) return fail("self");
  if (relation.blockedByTarget || relation.blockedTarget) return fail("blocked");
  if (relation.edge === "following") return fail("already_following");
  if (relation.edge === "requested") return fail("already_requested");
  return ok({ action: privacy.isPrivate ? "request" : "follow" });
}

/**
 * DM izni (Modül 6/7'nin ortak kuralı): birbirini takip edenler her zaman yazabilir.
 * Gizli hesap yalnızca takip ettiklerinden mesaj alır; herkese açık hesap, takip etmeyenden de
 * (bir kereye mahsus) "mesaj isteği" olarak alabilir.
 */
export function canSendDirectMessage(params: {
  recipientIsPrivate: boolean;
  senderFollowsRecipient: boolean;
  recipientBlockedSender: boolean;
  senderBlockedRecipient: boolean;
}): "allowed" | "as_request" | "blocked" {
  if (params.recipientBlockedSender || params.senderBlockedRecipient) return "blocked";
  if (params.senderFollowsRecipient) return "allowed";
  return params.recipientIsPrivate ? "blocked" : "as_request";
}

/** "@kullanici_adi" bahsetmelerini metinden çıkarır (yinelenenler tek kez). */
export function extractMentions(text: string): string[] {
  const found = text.matchAll(/(?:^|[^\w@])@([a-z0-9_]{3,20})(?![\w@])/gi);
  const seen = new Set<string>();
  for (const match of found) {
    const name = (match[1] ?? "").toLowerCase();
    if (name) seen.add(name);
  }
  return [...seen];
}
