import { jsonError, jsonOk } from "@/lib/http";
import { softDeleteOwnPost } from "@/lib/posts";
import { sessionUserFromHeaders } from "@/lib/viewer";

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
