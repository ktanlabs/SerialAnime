import { jsonError, jsonOk } from "@/lib/http";
import { countUnreadNotifications, listNotifications } from "@/lib/notifications";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [groups, unreadCount] = await Promise.all([listNotifications(user.id), countUnreadNotifications(user.id)]);
  return jsonOk({ groups, unreadCount });
}
