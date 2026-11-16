import { validatePostBody } from "@serialanime/shared";
import { isFeatureEnabled } from "@/lib/system/flags";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { createPost, listTimeline } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Akış. `before` imleci geçerli bir ISO tarih olmalı: bozuk bir değer eskiden veritabanı hatası
 * (500) üretiyordu; artık ilk sayfa döner.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  const raw = new URL(request.url).searchParams.get("before");
  const before = raw && !Number.isNaN(Date.parse(raw)) ? raw : null;
  const page = await listTimeline({ viewerId: user?.id ?? null, before, limit: 20 }).catch(() => ({
    posts: [],
    nextCursor: null,
  }));
  return jsonOk(page);
}

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  if (user.muted) return jsonError("muted", 403);
  if (user.frozen) return jsonError("frozen", 403);
  if (!(await isFeatureEnabled("posts_enabled"))) return jsonError("feature_disabled", 503);

  const body = await readJsonObject(request);
  if (!body || typeof body.body !== "string") return jsonError("invalid_body", 400);

  const text = validatePostBody(body.body);
  if (!text.ok) return jsonError(`post_${text.error}`, 400);

  // Kimlikler UUID olmalı: biçimsiz bir değer Postgres'te 22P02 hatası (500) üretiyordu.
  const parentId = body.parentId === undefined || body.parentId === null ? null : body.parentId;
  if (parentId !== null && (typeof parentId !== "string" || !UUID_RE.test(parentId)))
    return jsonError("invalid_body", 400);

  const quoteOfId = body.quoteOfId === undefined || body.quoteOfId === null ? null : body.quoteOfId;
  if (quoteOfId !== null && (typeof quoteOfId !== "string" || !UUID_RE.test(quoteOfId)))
    return jsonError("invalid_body", 400);
  if (quoteOfId !== null && parentId !== null) return jsonError("invalid_body", 400);

  const result = await createPost({
    author: { id: user.id, username: user.username, name: user.name, image: user.image },
    body: text.value,
    parentId,
    quoteOfId,
  });
  if (!result.ok) {
    const status = result.error === "rate_limited" ? 429 : result.error === "blocked" ? 403 : 404;
    return jsonError(result.error, status);
  }
  return jsonOk({ post: result.post }, 201);
}
