import { validatePostBody } from "@serialanime/shared";
import { isFeatureEnabled } from "@/lib/system/flags";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { createPost, listFeed, type FeedTab } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

function parseTab(value: string | null): FeedTab {
  return value === "for_you" ? "for_you" : "following";
}

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const tab = parseTab(new URL(request.url).searchParams.get("tab"));
  const posts = await listFeed(user.id, tab);
  return jsonOk({ posts });
}

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  if (user.muted) return jsonError("muted", 403);
  if (!(await isFeatureEnabled("posts_enabled"))) return jsonError("feature_disabled", 503);

  const body = await readJsonObject(request);
  if (!body || typeof body.body !== "string") return jsonError("invalid_body", 400);

  const text = validatePostBody(body.body);
  if (!text.ok) return jsonError(`post_${text.error}`, 400);

  const parentId = body.parentId === undefined || body.parentId === null ? null : body.parentId;
  if (parentId !== null && typeof parentId !== "string") return jsonError("invalid_body", 400);

  const result = await createPost({ author: { id: user.id, username: user.username }, body: text.value, parentId });
  if (!result.ok) {
    const status = result.error === "rate_limited" ? 429 : result.error === "blocked" ? 403 : 404;
    return jsonError(result.error, status);
  }
  return jsonOk({ post: result.post }, 201);
}

