import { validatePostBody } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { editOwnPost, softDeleteOwnPost } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

export async function DELETE(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const { postId } = await context.params;
  return (await softDeleteOwnPost(user.id, postId)) ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}

/** `{ body }` — kendi gönderisini düzenler. */
export async function PATCH(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  if (user.muted) return jsonError("muted", 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.body !== "string") return jsonError("invalid_body", 400);
  const text = validatePostBody(body.body);
  if (!text.ok) return jsonError(`post_${text.error}`, 400);

  const { postId } = await context.params;
  const result = await editOwnPost(user.id, postId, text.value);
  return result.ok ? jsonOk({ body: text.value, editedAt: result.editedAt }) : jsonError(result.error, 404);
}
