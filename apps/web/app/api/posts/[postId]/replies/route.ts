import { jsonError, jsonOk } from "@/lib/core/http";
import { listReplies } from "@/lib/community/posts";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ postId: string }>;
}

export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  const { postId } = await context.params;
  const replies = await listReplies(postId, user?.id ?? null);
  return jsonOk({ replies });
}
