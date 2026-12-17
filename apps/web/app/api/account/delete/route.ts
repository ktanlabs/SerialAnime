import { db, eq, schema, sql } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { finalizeAccount } from "@/lib/account/deletion";
import { writeAuditLog } from "@/lib/moderation/audit";
import { createNotification } from "@/lib/community/social";
import { ACCOUNT_DELETION_GRACE_DAYS, deletionDeadline, deletionRemaining } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/** Kullanıcının yazarak onaylaması gereken ifade (yanlışlıkla silmeyi imkânsız kılar). */
export const DELETE_CONFIRMATION = "HESABIMI SIL";

/**
 * Hesap silme akışı:
 * - POST `{ confirmation }` → silme TALEBİ oluşturur, tüm oturumları kapatır. Hesap hemen
 *   silinmez; `ACCOUNT_DELETION_GRACE_DAYS` günlük bekleme süresi başlar. Kullanıcı yeniden
 *   giriş yaptığında kalan süreyi görür, talebi iptal edebilir veya hemen silebilir.
 * - POST `{ confirmation, finalize: true }` → hesabı kalıcı olarak siler (bkz. `finalizeAccount`).
 * - DELETE → silme talebini iptal eder; geri alma yalnızca bekleme süresi içinde mümkündür.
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
    if (deletionRemaining(row.deletionRequestedAt).expired) {
      // Süre zaten dolmuş: hesap kalıcı olarak kapanır.
      await finalizeAccount(userId, { selfService: true, scheduled: true });
      return jsonOk({ deleted: true });
    }

    await finalizeAccount(userId, { selfService: true });
    return jsonOk({ deleted: true });
  }

  await db
    .update(schema.user)
    .set({ deletionRequestedAt: sql`now()`, updatedAt: sql`now()` })
    .where(eq(schema.user.id, userId));

  // Aktif tüm oturumlar kapatılır; kullanıcı otomatik olarak çıkış yapmış olur.
  await db.delete(schema.session).where(eq(schema.session.userId, userId)).catch(() => undefined);

  const scheduledAt = deletionDeadline(new Date());

  await Promise.all([
    writeAuditLog({
      actorId: userId,
      action: "account.delete.request",
      targetType: "user",
      targetId: userId,
      metadata: { selfService: true, scheduledAt: scheduledAt?.toISOString() ?? null },
    }).catch(() => undefined),
    createNotification({
      userId,
      type: "security",
      targetType: "account",
      targetId: "deletion_requested",
      body: `Hesabın için silinme talebi oluşturuldu. ${ACCOUNT_DELETION_GRACE_DAYS} gün içinde tekrar giriş yaparak talebini iptal edebilirsin.`,
      dedupeWindowMs: 0,
    }).catch(() => undefined),
  ]);

  return jsonOk({ deletionRequested: true, scheduledAt: scheduledAt?.toISOString() ?? null });
}

/** Silme talebini iptal eder; hesap normal kullanımına döner. */
export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);

  const [row] = await db
    .select({ deletionRequestedAt: schema.user.deletionRequestedAt, deletedAt: schema.user.deletedAt })
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id))
    .limit(1);
  if (!row?.deletionRequestedAt) return jsonError("deletion_not_requested", 409);
  if (row.deletedAt) return jsonError("account_deleted", 410);
  if (deletionRemaining(row.deletionRequestedAt).expired) {
    await finalizeAccount(session.user.id, { selfService: true, scheduled: true });
    return jsonError("deletion_expired", 410);
  }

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
