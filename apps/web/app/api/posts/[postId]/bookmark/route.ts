import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { setBookmark } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

export async function POST(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const active = body?.active;
  if (typeof active !== "boolean") return jsonError("invalid_body", 400);

  const { postId } = await context.params;
  const result = await setBookmark(user.id, postId, active);
  return result.ok ? jsonOk({ active }) : jsonError(result.error, 404);
}
