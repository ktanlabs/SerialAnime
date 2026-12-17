import { auth } from "@/lib/auth/auth";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { submitSanctionAppeal } from "@/lib/moderation/sanctions";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, number> = {
  invalid_message: 400,
  not_found: 404,
  not_appealable: 400,
  already_appealed: 409,
  not_active: 409,
};

/**
 * Ban itirazı gönderir. Banlı kullanıcının oturumu geçerlidir; bu yüzden kimlik burada
 * doğrudan oturumdan okunur (ban ekranı dışındaki hiçbir uç nokta banlıya açık değildir).
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const sanctionId = parsePositiveInt(body?.sanctionId);
  if (!body || sanctionId === null || typeof body.message !== "string") return jsonError("invalid_body", 400);

  const result = await submitSanctionAppeal({
    userId: session.user.id,
    sanctionId,
    message: body.message,
  });
  if (!result.ok) return jsonError(result.error, ERRORS[result.error] ?? 400);
  return jsonOk({ ok: true }, 201);
}
