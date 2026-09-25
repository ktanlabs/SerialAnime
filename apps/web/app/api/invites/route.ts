import { SITE_URL } from "@/lib/site";
import { jsonError, jsonOk } from "@/lib/http";
import { countSuccessfulInvites, getOrCreateInviteCode } from "@/lib/invites";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [code, invitedCount] = await Promise.all([getOrCreateInviteCode(user.id), countSuccessfulInvites(user.id)]);
  return jsonOk({ code, link: `${SITE_URL}/kayit?ref=${code}`, invitedCount });
}
