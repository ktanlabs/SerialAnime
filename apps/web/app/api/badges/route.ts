import { BADGE_DEFINITIONS } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { listEarnedBadgeIds } from "@/lib/engagement/gamification";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const earned = await listEarnedBadgeIds(user.id);
  return jsonOk({ badges: BADGE_DEFINITIONS.map((badge) => ({ ...badge, earned: earned.has(badge.id) })) });
}
