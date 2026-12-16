import "server-only";

import type { SessionUser } from "@/lib/auth/viewer";

export type InteractionKind = "content" | "social" | "profile" | "lists" | "rooms" | "follow";

/**
 * Hesap durumuna göre etkileşim kilidi. Sunucu tarafındaki tüm yazma uç noktaları bunu çağırır:
 * - Genel ban: siteyi gezmek serbest, her türlü etkileşim kapalı.
 * - Sohbet banı: yalnızca mesaj/yorum/topluluk paylaşımı kapalı; profil ve listeler serbest.
 * - Dondurulmuş / silinme talebi olan hesap: etkileşim yok.
 */
export function interactionBlock(
  user: Pick<SessionUser, "banned" | "chatBanned" | "frozen" | "deletionRequested">,
  kind: InteractionKind,
): "banned" | "muted" | "frozen" | "deletion_pending" | null {
  if (user.banned) return "banned";
  if (user.frozen) return "frozen";
  if (user.deletionRequested) return "deletion_pending";
  if ((kind === "content" || kind === "social" || kind === "rooms") && user.chatBanned) return "muted";
  return null;
}

export function interactionStatus(error: NonNullable<ReturnType<typeof interactionBlock>>): number {
  return error === "muted" ? 403 : 403;
}
