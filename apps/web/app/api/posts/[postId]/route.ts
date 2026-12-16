import { validatePostBody } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { editOwnPost, getPostById, softDeleteOwnPost } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Geçersiz kimlik 404: veritabanına hiç gitmeden döner (UUID olmayan değer SQL hatası üretiyordu). */
async function readPostId(context: Context): Promise<string | null> {
  const { postId } = await context.params;
  return UUID_RE.test(postId) ? postId : null;
}

/** Tek gönderi: native gönderi ekranı ve paylaşılan bağlantılar bunu okur. */
export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  const postId = await readPostId(context);
  if (!postId) return jsonError("not_found", 404);
  const post = await getPostById(postId, user?.id ?? null).catch(() => null);
  return post ? jsonOk({ post }) : jsonError("not_found", 404);
}

export async function DELETE(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const postId = await readPostId(context);
  if (!postId) return jsonError("not_found", 404);
  return (await softDeleteOwnPost(user.id, postId))
    ? jsonOk({ ok: true })
    : jsonError("not_found", 404);
}

/** `{ body }` — kendi gönderisini düzenler. */
export async function PATCH(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.body !== "string") return jsonError("invalid_body", 400);
  const text = validatePostBody(body.body);
  if (!text.ok) return jsonError(`post_${text.error}`, 400);

  const postId = await readPostId(context);
  if (!postId) return jsonError("not_found", 404);
  const result = await editOwnPost(user.id, postId, text.value);
  return result.ok
    ? jsonOk({ body: text.value, editedAt: result.editedAt })
    : jsonError(result.error, 404);
}
