import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { respondToRequest } from "@/lib/community/messaging";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ accept: boolean }` — mesaj isteğini kabul eder ya da reddeder (reddedilen konuşma silinir). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !body || typeof body.accept !== "boolean") return jsonError("invalid_body", 400);
  return (await respondToRequest(user.id, id, body.accept)) ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}
