import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { listConversations, startConversation } from "@/lib/community/messaging";
import { findProfileByUsername } from "@/lib/community/social";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { isFeatureEnabled } from "@/lib/system/flags";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  return jsonOk({ conversations: await listConversations(user.id) });
}

const STATUS = { blocked: 403, banned: 403, age_restricted: 403, not_found: 404, frozen: 403, muted: 403 } as const;

/** `{ username }` — kullanıcıyla konuşma başlatır (varsa mevcut konuşmayı döndürür). */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "social");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("messages_enabled"))) return jsonError("feature_disabled", 503);

  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string") return jsonError("invalid_body", 400);

  const profile = await findProfileByUsername(body.username.trim().replace(/^@/, "").toLowerCase());
  if (!profile) return jsonError("not_found", 404);

  const result = await startConversation(user.id, profile.id);
  if (!result.ok) return jsonError(result.error, STATUS[result.error]);
  return jsonOk({ conversationId: result.conversationId, asRequest: result.asRequest }, 201);
}
