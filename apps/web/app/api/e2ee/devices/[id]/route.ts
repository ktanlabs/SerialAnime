import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { revokeDevice } from "@/lib/community/messaging";
import { jsonError, jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cihazı iptal eder: bundan sonra gönderilen mesajlar o cihaz için sarmalanmaz. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);
  return (await revokeDevice(user.id, id)) ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}
