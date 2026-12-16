import { validateCommentBody } from "@serialanime/shared";
import { findViewableAnime } from "@/lib/catalog/catalog";
import {
  createComment,
  editOwnComment,
  listComments,
  softDeleteOwnComment,
} from "@/lib/community/comments";
import { isFeatureEnabled } from "@/lib/system/flags";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_EPISODE = 10_000;

/** `episode` yoksa null (anime geneli); varsa geçerli bir bölüm numarası olmalı. `undefined` → geçersiz. */
function parseEpisode(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  return parsePositiveInt(value, MAX_EPISODE) ?? undefined;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const animeId = parsePositiveInt(params.get("animeId"));
  const episode = parseEpisode(params.get("episode"));
  if (animeId === null || episode === undefined) return jsonError("invalid_query", 400);

  const user = await sessionUserFromHeaders(request.headers);
  // Anonim izleyici de okuyabilir; ama 18+ kayıtların yorumları yetkisizlere kapalıdır.
  if (!(await findViewableAnime(user?.viewer ?? null, animeId))) return jsonError("not_found", 404);

  const comments = await listComments({ animeId, episode, viewerUserId: user?.id ?? null });
  return jsonOk({ comments, signedIn: user !== null });
}

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("comments_enabled"))) return jsonError("feature_disabled", 503);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  const episode = parseEpisode(body.episode);
  if (animeId === null || episode === undefined) return jsonError("invalid_body", 400);

  const parentId = body.parentId === undefined || body.parentId === null ? null : body.parentId;
  if (parentId !== null && (typeof parentId !== "string" || !UUID_RE.test(parentId))) {
    return jsonError("invalid_parent", 400);
  }

  if (typeof body.body !== "string") return jsonError("invalid_body", 400);
  const text = validateCommentBody(body.body);
  if (!text.ok) return jsonError(`comment_${text.error}`, 400);

  if (body.isSpoiler !== undefined && typeof body.isSpoiler !== "boolean")
    return jsonError("invalid_body", 400);

  if (!(await findViewableAnime(user.viewer, animeId))) return jsonError("not_found", 404);

  const result = await createComment({
    user: { id: user.id, username: user.username, image: user.image },
    animeId,
    episode,
    parentId,
    body: text.value,
    isSpoiler: body.isSpoiler === true,
  });

  if (!result.ok) return jsonError(result.error, result.error === "rate_limited" ? 429 : 400);
  return jsonOk({ comment: result.comment }, 201);
}

export async function DELETE(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID_RE.test(id)) return jsonError("invalid_query", 400);

  const deleted = await softDeleteOwnComment(user.id, id);
  return deleted ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}

/** `{ id, body, isSpoiler? }` — kendi yorumunu düzenler. */
export async function PATCH(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (
    !body ||
    typeof body.id !== "string" ||
    !UUID_RE.test(body.id) ||
    typeof body.body !== "string"
  ) {
    return jsonError("invalid_body", 400);
  }
  if (body.isSpoiler !== undefined && typeof body.isSpoiler !== "boolean")
    return jsonError("invalid_body", 400);

  const text = validateCommentBody(body.body);
  if (!text.ok) return jsonError(`comment_${text.error}`, 400);

  const result = await editOwnComment(user.id, body.id, text.value, body.isSpoiler === true);
  return result.ok ? jsonOk({ editedAt: result.editedAt }) : jsonError(result.error, 404);
}
