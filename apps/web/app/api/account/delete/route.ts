import { db, eq, schema, sql } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { writeAuditLog } from "@/lib/moderation/audit";
import { createNotification } from "@/lib/community/social";
import { DELETED_USER_NAME } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/** Kullanıcının yazarak onaylaması gereken ifade (yanlışlıkla silmeyi imkânsız kılar). */
export const DELETE_CONFIRMATION = "HESABIMI SIL";

/**
 * Hesap silme akışı:
 * - POST `{ confirmation }` → silme TALEBİ oluşturur (hesap hemen silinmez; özel durum ekranı açılır).
 * - POST `{ confirmation, finalize: true }` → hesabı kalıcı olarak siler: oturumlar kapanır, kimlik
 *   anonimleştirilir; geçmiş içeriklerde ad "Silinen Kullanıcı" olarak görünür.
 * - DELETE → silme talebini iptal eder.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  const confirmation =
    typeof body?.confirmation === "string" ? body.confirmation.trim().toLocaleUpperCase("tr") : "";
  if (confirmation !== DELETE_CONFIRMATION) return jsonError("confirmation_mismatch", 400);

  const userId = session.user.id;

  if (body?.finalize === true) {
    const [row] = await db
      .select({ deletionRequestedAt: schema.user.deletionRequestedAt })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);
    if (!row?.deletionRequestedAt) return jsonError("deletion_not_requested", 409);

    await writeAuditLog({
      actorId: userId,
      action: "account.delete",
      targetType: "user",
      targetId: userId,
      metadata: { selfService: true, finalized: true },
    }).catch(() => undefined);

    // Geçmiş içerik korunur; kimlik anonimleştirilir. E-posta/oturum/hesap kayıtları temizlenir.
    await db
      .update(schema.user)
      .set({
        name: DELETED_USER_NAME,
        displayUsername: null,
        email: `deleted-${userId}@deleted.serialanime.invalid`,
        emailVerified: false,
        image: null,
        bio: null,
        socialLinks: [],
        favoriteAnimeId: null,
        isPrivate: false,
        deletedAt: sql`now()`,
        updatedAt: sql`now()`,
      })
      .where(eq(schema.user.id, userId));
    await Promise.all([
      db.delete(schema.session).where(eq(schema.session.userId, userId)).catch(() => undefined),
      db.delete(schema.account).where(eq(schema.account.userId, userId)).catch(() => undefined),
      db.delete(schema.passkey).where(eq(schema.passkey.userId, userId)).catch(() => undefined),
    ]);
    return jsonOk({ deleted: true });
  }

  await db
    .update(schema.user)
    .set({ deletionRequestedAt: sql`now()`, updatedAt: sql`now()` })
    .where(eq(schema.user.id, userId));

  await Promise.all([
    writeAuditLog({
      actorId: userId,
      action: "account.delete.request",
      targetType: "user",
      targetId: userId,
      metadata: { selfService: true },
    }).catch(() => undefined),
    createNotification({
      userId,
      type: "security",
      targetType: "account",
      targetId: "deletion_requested",
      body: "Hesabın için silinme talebi oluşturuldu. Giriş yaptığında hesabının durumunu görebilir ve talebi iptal edebilirsin.",
      dedupeWindowMs: 0,
    }).catch(() => undefined),
  ]);

  return jsonOk({ deletionRequested: true });
}

/** Silme talebini iptal eder; hesap normal kullanımına döner. */
export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  await db
    .update(schema.user)
    .set({ deletionRequestedAt: null, updatedAt: sql`now()` })
    .where(eq(schema.user.id, session.user.id));

  await writeAuditLog({
    actorId: session.user.id,
    action: "account.delete.cancel",
    targetType: "user",
    targetId: session.user.id,
    metadata: { selfService: true },
  }).catch(() => undefined);

  return jsonOk({ deletionRequested: false });
}
