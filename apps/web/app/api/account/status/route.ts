import { auth } from "@/lib/auth/auth";
import { getEnforcementState, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const EMPTY = {
  signedIn: false,
  banned: false,
  chatBanned: false,
  frozen: false,
  deletionRequested: false,
  emailVerified: true,
  reason: null as string | null,
  expiresAt: null as string | null,
  chatBanReason: null as string | null,
  chatBanExpiresAt: null as string | null,
};

function active(item: { revokedAt: string | null; expiresAt: string | null }): boolean {
  return item.revokedAt === null && (item.expiresAt === null || Date.parse(item.expiresAt) > Date.now());
}

/**
 * Oturum sahibinin güvenlik ve hesap durumu. Banlı kullanıcı artık siteyi gezebilir;
 * kabuk bu bilgiyle etkileşimleri kilitler ve uyarı şeridini gösterir.
 */
export async function GET(request: Request) {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return jsonOk(EMPTY);
  }
  if (!session) return jsonOk(EMPTY);

  const [enforcement, sanctions] = await Promise.all([
    getEnforcementState(session.user.id).catch(() => ({ muted: false, chatBanned: false, banned: false })),
    listSanctionsForUser(session.user.id).catch(() => []),
  ]);
  const ban = sanctions.find(
    (item) => (item.type === "perma_ban" || item.type === "temp_ban") && active(item),
  );
  const chatBan = sanctions.find(
    (item) => (item.type === "chat_ban" || item.type === "mute") && active(item),
  );
  const user = session.user as typeof session.user & {
    frozenAt?: Date | string | null;
    deletionRequestedAt?: Date | string | null;
  };

  return jsonOk({
    signedIn: true,
    banned: enforcement.banned,
    chatBanned: enforcement.chatBanned,
    frozen: Boolean(user.frozenAt),
    deletionRequested: Boolean(user.deletionRequestedAt),
    emailVerified: Boolean((session.user as { emailVerified?: boolean }).emailVerified),
    reason: ban?.reason ?? null,
    expiresAt: ban?.expiresAt ?? null,
    chatBanReason: chatBan?.reason ?? null,
    chatBanExpiresAt: chatBan?.expiresAt ?? null,
  });
}
