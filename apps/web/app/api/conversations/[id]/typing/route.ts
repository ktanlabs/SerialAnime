import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { markTyping } from "@/lib/community/messaging";
import { jsonError, jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);
  await markTyping(user.id, id).catch(() => false);
  return jsonOk({ ok: true });
}