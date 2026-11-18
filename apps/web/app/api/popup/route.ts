import { NextResponse } from "next/server";
import { getActivePopup, markPopupSeen } from "@/lib/content/popups";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Oturum sahibi için yayındaki ve HENÜZ GÖRÜLMEMİŞ popup. Kişiye özel olduğu için
 * yanıt önbelleğe alınmaz.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  const popup = await getActivePopup(user?.id ?? null).catch(() => null);
  return NextResponse.json({ popup }, { headers: { "Cache-Control": "private, no-store" } });
}

/** `{ popupId }` → kullanıcı popup'ı gördü; bir daha gösterilmez. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonOk({ ok: true });

  const body = await readJsonObject(request);
  const popupId = typeof body?.popupId === "string" ? body.popupId : "";
  if (!popupId) return jsonError("invalid_body", 400);

  await markPopupSeen(user.id, popupId).catch(() => false);
  return jsonOk({ ok: true });
}
