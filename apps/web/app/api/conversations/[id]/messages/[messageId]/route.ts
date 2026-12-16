import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { deleteMessage, editMessage } from "@/lib/community/messaging";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { isFeatureEnabled } from "@/lib/system/flags";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ text }` — kendi mesajını düzenler (yalnızca gönderen). */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; messageId: string }> },
) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "social");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("messages_enabled"))) return jsonError("feature_disabled", 503);

  const { id, messageId } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !UUID_RE.test(messageId) || !body) {
    return jsonError("invalid_body", 400);
  }

  const result = await editMessage(user.id, id, messageId, body.text);
  if (!result.ok) {
    const status = result.error === "invalid_text" ? 400 : result.error === "forbidden" ? 403 : 404;
    return jsonError(result.error, status);
  }
  return jsonOk({ ok: true });
}

/** Kendi mesajını siler (yumuşak silme; başkasının mesajı silinemez). */
export async function DELETE(request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "social");
  if (block) return jsonError(block, 403);
  const { id, messageId } = await context.params;
  if (!UUID_RE.test(id) || !UUID_RE.test(messageId)) return jsonError("invalid_body", 400);

  const deleted = await deleteMessage(user.id, id, messageId);
  return deleted ? jsonOk({ deleted: true }) : jsonError("not_found", 404);
}
