import { BADGE_DEFINITIONS } from "@ktanime/shared";
import { jsonError, jsonOk } from "@/lib/http";
import { listEarnedBadgeIds } from "@/lib/gamification";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const earned = await listEarnedBadgeIds(user.id);
  return jsonOk({ badges: BADGE_DEFINITIONS.map((badge) => ({ ...badge, earned: earned.has(badge.id) })) });
}
