import { jsonError, jsonOk } from "@/lib/core/http";
import { markAllNotificationsRead } from "@/lib/community/notifications";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  await markAllNotificationsRead(user.id);
  return jsonOk({ ok: true });
}
