import { db, eq, schema } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { writeAuditLog } from "@/lib/moderation/audit";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/** Kullanıcının yazarak onaylaması gereken ifade (yanlışlıkla silmeyi imkânsız kılar). */
export const DELETE_CONFIRMATION = "HESABIMI SIL";

/**
 * Hesabı ve ona bağlı TÜM verileri kalıcı olarak siler.
 *
 * Silme yalnızca oturum sahibinin kendisi için çalışır; onay ifadesi istemciden gelir ve sunucuda
 * birebir doğrulanır. İlişkili tablolar `ON DELETE CASCADE` ile temizlenir (gönderiler, mesajlar,
 * kütüphane, oturumlar, cihazlar...). Denetim günlüğüne kimliksiz bir kayıt düşülür.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const confirmation = typeof body?.confirmation === "string" ? body.confirmation.trim().toLocaleUpperCase("tr") : "";
  if (confirmation !== DELETE_CONFIRMATION) return jsonError("confirmation_mismatch", 400);

  const userId = session.user.id;
  await writeAuditLog({
    actorId: userId,
    action: "account.delete",
    targetType: "user",
    targetId: userId,
    metadata: { selfService: true },
  }).catch(() => undefined);

  const deleted = await db.delete(schema.user).where(eq(schema.user.id, userId)).returning({ id: schema.user.id });
  if (deleted.length === 0) return jsonError("not_found", 404);

  return jsonOk({ deleted: true });
}
