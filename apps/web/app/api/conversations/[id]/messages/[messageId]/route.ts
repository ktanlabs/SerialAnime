import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { deleteMessage } from "@/lib/community/messaging";
import { jsonError, jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Kendi mesajını siler (yumuşak silme; başkasının mesajı silinemez). */
export async function DELETE(request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id, messageId } = await context.params;
  if (!UUID_RE.test(id) || !UUID_RE.test(messageId)) return jsonError("invalid_body", 400);

  const deleted = await deleteMessage(user.id, id, messageId);
  return deleted ? jsonOk({ deleted: true }) : jsonError("not_found", 404);
}
