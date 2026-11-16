import { jsonError, jsonOk } from "@/lib/core/http";
import { listReplies } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  const { postId } = await context.params;
  if (!UUID_RE.test(postId)) return jsonError("not_found", 404);
  const replies = await listReplies(postId, user?.id ?? null).catch(() => []);
  return jsonOk({ replies });
}
