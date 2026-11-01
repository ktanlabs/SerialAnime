import { SITE_URL } from "@/lib/core/site";
import { jsonError, jsonOk } from "@/lib/core/http";
import { countSuccessfulInvites, getOrCreateInviteCode } from "@/lib/engagement/invites";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [code, invitedCount] = await Promise.all([getOrCreateInviteCode(user.id), countSuccessfulInvites(user.id)]);
  return jsonOk({ code, link: `${SITE_URL}/kayit?ref=${code}`, invitedCount });
}
