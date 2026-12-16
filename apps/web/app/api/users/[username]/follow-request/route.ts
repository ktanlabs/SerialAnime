import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { findProfileByUsername, respondToFollowRequest } from "@/lib/community/social";
import { interactionBlock } from "@/lib/auth/guards";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ username: string }>;
}

/** Gizli hesap sahibinin bekleyen isteği onaylaması/reddetmesi. `{ requesterUsername, accept }`. */
export async function PATCH(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "follow");
  if (block) return jsonError(block, 403);

  // URL'deki kullanıcı adı isteği gönderen kullanıcıdır; isteği yanıtlayan her zaman oturum sahibidir.
  const body = await readJsonObject(request);
  if (!body || typeof body.requesterUsername !== "string" || typeof body.accept !== "boolean") {
    return jsonError("invalid_body", 400);
  }

  const requester = await findProfileByUsername(body.requesterUsername);
  if (!requester) return jsonError("not_found", 404);

  const handled = await respondToFollowRequest(user.id, requester.id, body.accept);
  return handled ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}
