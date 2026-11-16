import { db, eq, schema, sql } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Hesabı dondurur / dondurmayı kaldırır.
 *
 * Dondurma oturumu kapatmaz: kullanıcı yeniden giriş yapmak zorunda kalmadan tek dokunuşla geri
 * dönebilir. Dondurulmuş hesap içerik göremez, gönderi/mesaj yazamaz (kabuk "donduruldu" ekranı
 * gösterir). Silme DEĞİLDİR; veriler korunur.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.frozen !== "boolean") return jsonError("invalid_body", 400);

  await db
    .update(schema.user)
    .set({ frozenAt: body.frozen ? sql`now()` : null, updatedAt: sql`now()` })
    .where(eq(schema.user.id, session.user.id));

  return jsonOk({ frozen: body.frozen });
}
