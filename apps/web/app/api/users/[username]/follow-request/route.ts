import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { findProfileByUsername, respondToFollowRequest } from "@/lib/community/social";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ username: string }>;
}

/** Gizli hesap sahibinin bekleyen isteği onaylaması/reddetmesi. `{ requesterUsername, accept }`. */
export async function PATCH(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const target = await findProfileByUsername((await context.params).username);
  if (!target || target.id !== user.id) return jsonError("not_found", 404);

  const body = await readJsonObject(request);
  if (!body || typeof body.requesterUsername !== "string" || typeof body.accept !== "boolean") {
    return jsonError("invalid_body", 400);
  }

  const requester = await findProfileByUsername(body.requesterUsername);
  if (!requester) return jsonError("not_found", 404);

  const handled = await respondToFollowRequest(user.id, requester.id, body.accept);
  return handled ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}
