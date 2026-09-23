import { jsonError, jsonOk } from "@/lib/http";
import { markAllNotificationsRead } from "@/lib/notifications";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  await markAllNotificationsRead(user.id);
  return jsonOk({ ok: true });
}
