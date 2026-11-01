import { jsonError, jsonOk } from "@/lib/core/http";
import { listQuestsForUser } from "@/lib/engagement/gamification";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  return jsonOk({ quests: await listQuestsForUser(user.id) });
}
