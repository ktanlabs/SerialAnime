import { validatePostBody } from "@serialanime/shared";
import { isFeatureEnabled } from "@/lib/system/flags";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { createPost, isTimelineSort, listTimeline, normalizeHashtag } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Akış. İmleç biçimi sıralamaya bağlıdır: `latest` akışında ISO tarih, sıralı akışlarda offset.
 * Bozuk bir değer eskiden veritabanı hatası (500) üretiyordu; artık ilk sayfa döner.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  const params = new URL(request.url).searchParams;
  const rawSort = params.get("sort");
  const sort = isTimelineSort(rawSort) ? rawSort : "latest";
  const raw = params.get("before");
  const before = sort !== "latest" ? null : raw && !Number.isNaN(Date.parse(raw)) ? raw : null;
  const parsedOffset = raw ? Number.parseInt(raw, 10) : 0;
  const offset = Number.isSafeInteger(parsedOffset) && parsedOffset > 0 ? parsedOffset : 0;

  // Etiket akışı sayfası da aynı uçtan beslenir: sekme değişince genel akışa düşmesin.
  const hashtag = normalizeHashtag(params.get("hashtag") ?? "") || undefined;

  const page = await listTimeline({
    viewerId: user?.id ?? null,
    before,
    sort,
    offset,
    limit: 20,
    ...(hashtag ? { hashtag } : {}),
  }).catch((): { posts: []; nextCursor: null } => ({ posts: [], nextCursor: null }));
  return jsonOk(page);
}

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("posts_enabled"))) return jsonError("feature_disabled", 503);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);
  const rawBody = typeof body.body === "string" ? body.body : "";
  const animeId = body.animeId === undefined || body.animeId === null ? null : parsePositiveInt(body.animeId);
  if (body.animeId !== undefined && body.animeId !== null && animeId === null) return jsonError("invalid_body", 400);
  if (rawBody.trim().length === 0 && animeId === null) return jsonError("invalid_body", 400);
  const text = rawBody.trim().length > 0 ? validatePostBody(rawBody) : { ok: true as const, value: "" };
  if (!text.ok) return jsonError(`post_${(text as { error: string }).error}`, 400);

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
    animeId,
  });
  if (!result.ok) {
    const status = result.error === "rate_limited" ? 429 : result.error === "blocked" ? 403 : 404;
    return jsonError(result.error, status);
  }
  return jsonOk({ post: result.post }, 201);
}
