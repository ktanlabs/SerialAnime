import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { redeemInvite } from "@/lib/engagement/invites";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const ERROR_STATUS: Record<string, number> = { invalid_code: 404, self_invite: 400, already_redeemed: 409 };

/**
 * `?dogrulandi=1` ile giriş sayfasına dönen YENİ doğrulanmış kullanıcı, sakladığı davet kodunu
 * buraya gönderir (bkz. `components/auth/LoginForm.tsx`). Aynı kullanıcı ikinci kez çağırırsa
 * `already_redeemed` döner — zararsız, tekrar ödül vermez.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.code !== "string") return jsonError("invalid_body", 400);

  const result = await redeemInvite(user.id, body.code);
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ ok: true });
}
