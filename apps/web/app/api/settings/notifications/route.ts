import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from "@/lib/core/notification-prefs";
import { setNotificationPreferences } from "@/lib/core/settings";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * `{ follows?: boolean, likes?: boolean, replies?: boolean, reposts?: boolean, mentions?: boolean, system?: boolean }`
 * — gövdede bulunan kategoriler değişir; bilinmeyen anahtarlar yok sayılır, geçersiz tür 400 döner.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const changes: Partial<Record<NotificationCategory, boolean>> = {};
  for (const category of NOTIFICATION_CATEGORIES) {
    if (!(category in body)) continue;
    const value = body[category];
    if (typeof value !== "boolean") return jsonError("invalid_body", 400);
    changes[category] = value;
  }

  if (Object.keys(changes).length === 0) return jsonError("invalid_body", 400);

  await setNotificationPreferences(user.id, changes);
  return jsonOk({ ok: true });
}
