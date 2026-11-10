import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { deleteConversation, getConversationFor } from "@/lib/community/messaging";
import { jsonError, jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);
  const detail = await getConversationFor(user.id, id);
  return detail ? jsonOk({ conversation: detail }) : jsonError("not_found", 404);
}

/** Sohbeti kullanıcının listesinden kaldırır (iki taraf da silerse konuşma tamamen silinir). */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);
  const removed = await deleteConversation(user.id, id);
  return removed ? jsonOk({ deleted: true }) : jsonError("not_found", 404);
}
