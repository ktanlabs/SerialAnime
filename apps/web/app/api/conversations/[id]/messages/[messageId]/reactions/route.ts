import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { toggleReaction } from "@/lib/community/messaging";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { isFeatureEnabled } from "@/lib/system/flags";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ emoji }` — tepki bırakır; aynı emoji tekrar gönderilirse kaldırır. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; messageId: string }> },
) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "social");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("messages_enabled"))) return jsonError("feature_disabled", 503);

  const { id, messageId } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !UUID_RE.test(messageId) || !body) {
    return jsonError("invalid_body", 400);
  }

  const result = await toggleReaction(user.id, id, messageId, body.emoji);
  if (!result.ok) {
    return jsonError(result.error, result.error === "invalid_emoji" ? 400 : 404);
  }
  return jsonOk({ reactions: result.reactions });
}
