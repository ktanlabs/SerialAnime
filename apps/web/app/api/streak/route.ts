import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { getStreakSummary } from "@/lib/engagement/streak";

export const dynamic = "force-dynamic";

/** Girişli kullanıcının seri durumu: günlük kart ve haftalık görünüm için. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const summary = await getStreakSummary(user.id).catch(() => null);
  if (!summary) return jsonError("unavailable", 503);

  return jsonOk(summary);
}
