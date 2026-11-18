import { approvePairing, approvePairingByCode, readAuthSessionCookie } from "@/lib/auth/pairing";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

/**
 * Girişli telefondan onay: eşleştirmeye oturum çerezi yazılır. TV birkaç saniye içinde alır.
 * Gövde: `{ secret }` (QR akışı) ya da `{ code }` (TV'de görünen 6 haneli kod).
 *
 * Kod yolu, QR okutamayan kullanıcı için vardır; iki yol da aynı tek kullanımlık kaydı tüketir.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const secret = typeof body?.secret === "string" ? body.secret.trim() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!secret && !code) return jsonError("invalid_secret", 400);

  const cookie = readAuthSessionCookie(request.headers.get("cookie"));
  if (!cookie) return jsonError("no_session", 400);

  const result = secret
    ? await approvePairing({ secret, userId: user.id, cookie }).catch(() => "not_found" as const)
    : await approvePairingByCode({ code, userId: user.id, cookie }).catch(
        () => "not_found" as const,
      );

  if (result === "not_found") return jsonError("not_found", 404);
  if (result === "expired") return jsonError("expired", 410);
  if (result === "already") return jsonError("already", 409);

  await writeAuditLog({
    actorId: user.id,
    action: "auth.device_pair",
    targetType: "device_pairing",
    targetId: user.id,
  }).catch(() => undefined);

  return jsonOk({ ok: true });
}
