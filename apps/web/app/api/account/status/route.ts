import { auth } from "@/lib/auth/auth";
import { getEnforcementState, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Oturum sahibinin güvenlik durumu. `sessionUserFromHeaders` yasaklı kullanıcıyı `null` döndürdüğü
 * için kabuk, yasak ekranını ancak buradan öğrenebilir. E-posta doğrulaması da buradan gelir.
 */
export async function GET(request: Request) {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return jsonOk({
      signedIn: false,
      banned: false,
      frozen: false,
      emailVerified: true,
      reason: null,
      expiresAt: null,
    });
  }
  if (!session)
    return jsonOk({
      signedIn: false,
      banned: false,
      frozen: false,
      emailVerified: true,
      reason: null,
      expiresAt: null,
    });

  const [enforcement, sanctions] = await Promise.all([
    getEnforcementState(session.user.id).catch(() => ({ muted: false, banned: false })),
    listSanctionsForUser(session.user.id).catch(() => []),
  ]);
  const ban = sanctions.find(
    (item) =>
      (item.type === "perma_ban" || item.type === "temp_ban") &&
      item.revokedAt === null &&
      (item.expiresAt === null || Date.parse(item.expiresAt) > Date.now()),
  );

  return jsonOk({
    signedIn: true,
    banned: enforcement.banned,
    frozen: Boolean((session.user as { frozenAt?: Date | string | null }).frozenAt),
    emailVerified: Boolean((session.user as { emailVerified?: boolean }).emailVerified),
    reason: ban?.reason ?? null,
    expiresAt: ban?.expiresAt ?? null,
  });
}
