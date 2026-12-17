import { db, eq, schema } from "@serialanime/db";
import { deletionRemaining, type SanctionAppealStatus } from "@serialanime/shared";
import { auth } from "@/lib/auth/auth";
import { getEnforcementState, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { finalizeAccount } from "@/lib/account/deletion";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const EMPTY = {
  signedIn: false,
  banned: false,
  chatBanned: false,
  frozen: false,
  deletionRequested: false,
  deletionRequestedAt: null as string | null,
  deletionScheduledAt: null as string | null,
  emailVerified: true,
  reason: null as string | null,
  expiresAt: null as string | null,
  chatBanReason: null as string | null,
  chatBanExpiresAt: null as string | null,
  sanctionId: null as number | null,
  appealStatus: null as SanctionAppealStatus | null,
  appealMessage: null as string | null,
  appealSubmittedAt: null as string | null,
  appealReviewNote: null as string | null,
};

function active(item: { revokedAt: string | null; expiresAt: string | null }): boolean {
  return item.revokedAt === null && (item.expiresAt === null || Date.parse(item.expiresAt) > Date.now());
}

/**
 * Oturum sahibinin güvenlik ve hesap durumu. Banlı kullanıcı normal özelliklere erişemez;
 * buna karşılık bu uç nokta ban ekranının gerekçe, bitiş ve itiraz bilgisini besler.
 * Süresi dolmuş hesap silme talepleri burada da sonlandırılır (cron bağımsız güvence).
 */
export async function GET(request: Request) {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return jsonOk(EMPTY);
  }
  if (!session) return jsonOk(EMPTY);

  const userId = session.user.id;
  const [enforcement, sanctions, row] = await Promise.all([
    getEnforcementState(userId).catch(() => ({ muted: false, chatBanned: false, banned: false })),
    listSanctionsForUser(userId).catch(() => []),
    db
      .select({
        frozenAt: schema.user.frozenAt,
        deletionRequestedAt: schema.user.deletionRequestedAt,
        deletedAt: schema.user.deletedAt,
      })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1)
      .then((rows) => rows[0] ?? null)
      .catch(() => null),
  ]);

  if (row?.deletedAt) return jsonOk(EMPTY);

  const requestedAt = row?.deletionRequestedAt ?? null;
  if (requestedAt && deletionRemaining(requestedAt).expired) {
    await finalizeAccount(userId, { selfService: true, scheduled: true }).catch(() => undefined);
    return jsonOk(EMPTY);
  }

  const ban = sanctions.find(
    (item) => (item.type === "perma_ban" || item.type === "temp_ban") && active(item),
  );
  const chatBan = sanctions.find(
    (item) => (item.type === "chat_ban" || item.type === "mute") && active(item),
  );

  return jsonOk({
    signedIn: true,
    banned: enforcement.banned,
    chatBanned: enforcement.chatBanned,
    frozen: Boolean(row?.frozenAt),
    deletionRequested: Boolean(requestedAt),
    deletionRequestedAt: requestedAt ? requestedAt.toISOString() : null,
    deletionScheduledAt: deletionRemaining(requestedAt).scheduledAt?.toISOString() ?? null,
    emailVerified: Boolean((session.user as { emailVerified?: boolean }).emailVerified),
    reason: ban?.reason ?? null,
    expiresAt: ban?.expiresAt ?? null,
    chatBanReason: chatBan?.reason ?? null,
    chatBanExpiresAt: chatBan?.expiresAt ?? null,
    sanctionId: ban?.id ?? null,
    appealStatus: ban?.appealStatus ?? null,
    appealMessage: ban?.appealMessage ?? null,
    appealSubmittedAt: ban?.appealSubmittedAt ?? null,
    appealReviewNote: ban?.appealReviewNote ?? null,
  });
}
