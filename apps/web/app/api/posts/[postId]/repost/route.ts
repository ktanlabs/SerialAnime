import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { setRepost } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  const active = body?.active;
  if (typeof active !== "boolean") return jsonError("invalid_body", 400);

  const { postId } = await context.params;
  if (!UUID_RE.test(postId)) return jsonError("not_found", 404);
  const result = await setRepost(
    { id: user.id, username: user.username, name: user.name, image: user.image },
    postId,
    active,
  );
  return result.ok ? jsonOk({ active }) : jsonError(result.error, 404);
}
