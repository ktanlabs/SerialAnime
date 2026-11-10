import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { setRepost } from "@/lib/community/posts";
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
  const result = await setRepost({ id: user.id, username: user.username, name: user.name, image: user.image }, postId, active);
  return result.ok ? jsonOk({ active }) : jsonError(result.error, 404);
}
