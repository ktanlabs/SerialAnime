import { jsonError, jsonOk } from "@/lib/core/http";
import { countUnreadNotifications, listNotificationItems } from "@/lib/community/notifications";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [groups, unreadCount] = await Promise.all([
    listNotificationItems(user.id),
    countUnreadNotifications(user.id),
  ]);
  return jsonOk({ groups, unreadCount });
}
