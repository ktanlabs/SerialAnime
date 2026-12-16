import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { setCommentLike } from "@/lib/community/comments";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handle(request: Request, liked: boolean) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.id !== "string" || !UUID_RE.test(body.id)) return jsonError("invalid_body", 400);

  const result = await setCommentLike(user.id, body.id, liked);
  return result.ok ? jsonOk({ likeCount: result.likeCount }) : jsonError(result.error, 404);
}

/** `{ id }` — yorumu beğenir. */
export const POST = (request: Request) => handle(request, true);
/** `{ id }` — beğeniyi geri alır. */
export const DELETE = (request: Request) => handle(request, false);
