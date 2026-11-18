import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { dismissAnnouncement } from "@/lib/content/announcements";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * "Bu duyuruyu bir daha gösterme" kaydı. Giriş yapmış kullanıcıda kalıcıdır (veritabanı);
 * ziyaretçide istemci tarafındaki yerel kayıt kullanılır (bkz. AnnouncementPopup).
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const id = typeof body?.id === "string" ? body.id : null;
  if (!id || !UUID_RE.test(id)) return jsonError("invalid_announcement", 400);

  await dismissAnnouncement(user.id, id);
  return jsonOk({ ok: true });
}
