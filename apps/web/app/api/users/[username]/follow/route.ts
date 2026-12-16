import { jsonError, jsonOk } from "@/lib/core/http";
import { findProfileByUsername, followUser, unfollowUser } from "@/lib/community/social";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ username: string }>;
}

const ERROR_STATUS: Record<string, number> = {
  self: 400,
  blocked: 403,
  already_following: 409,
  already_requested: 409,
  not_found: 401,
};

export async function POST(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "follow");
  if (block) return jsonError(block, 403);

  const target = await findProfileByUsername((await context.params).username);
  if (!target) return jsonError("not_found", 404);

  const result = await followUser(user.id, target);
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ state: result.state });
}

export async function DELETE(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "follow");
  if (block) return jsonError(block, 403);

  const target = await findProfileByUsername((await context.params).username);
  if (!target) return jsonError("not_found", 404);

  await unfollowUser(user.id, target.id);
  return jsonOk({ state: "not_following" });
}
