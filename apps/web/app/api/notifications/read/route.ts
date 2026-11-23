import { jsonError, jsonOk } from "@/lib/core/http";
import { markAllNotificationsRead, markNotificationsReadForTarget } from "@/lib/community/notifications";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Gövde yoksa tüm bildirimler okundu sayılır.
 * `{ targetId }` verilirse yalnızca o gönderiye ait bildirimler işaretlenir (bildirime tıklama).
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = (await request.json().catch(() => null)) as { targetId?: unknown } | null;
  const targetId =
    typeof body?.targetId === "string" && body.targetId.length > 0 && body.targetId.length <= 100
      ? body.targetId
      : null;

  if (targetId) await markNotificationsReadForTarget(user.id, targetId);
  else await markAllNotificationsRead(user.id);

  return jsonOk({ ok: true });
}
