import "server-only";

import { and, db, eq, isNotNull, isNull, lt, schema, sql } from "@serialanime/db";
import { ACCOUNT_DELETION_GRACE_MS, DELETED_USER_NAME } from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";

/**
 * Hesabı kalıcı olarak siler (anonimleştirir).
 *
 * Geçmiş içerikler korunur: yazar adı "Silinen Kullanıcı" olarak görünür. E-posta, oturumlar,
 * bağlı giriş hesapları ve geçiş anahtarları temizlenir; kişisel alanlar boşaltılır.
 * Hem kullanıcının kendi isteğiyle ("hemen sil") hem de bekleme süresi dolan zamanlanmış
 * silmeler için tek giriş noktasıdır.
 */
export async function finalizeAccount(
  userId: string,
  metadata: Record<string, unknown> = { selfService: true },
): Promise<void> {
  await writeAuditLog({
    actorId: userId,
    action: "account.delete",
    targetType: "user",
    targetId: userId,
    metadata: { ...metadata, finalized: true },
  }).catch(() => undefined);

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
      frozenAt: null,
      deletionRequestedAt: null,
      preferredGenres: [],
      pushToken: null,
      pushPlatform: null,
      deletedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(eq(schema.user.id, userId));

  await Promise.all([
    db.delete(schema.session).where(eq(schema.session.userId, userId)).catch(() => undefined),
    db.delete(schema.account).where(eq(schema.account.userId, userId)).catch(() => undefined),
    db.delete(schema.passkey).where(eq(schema.passkey.userId, userId)).catch(() => undefined),
  ]);
}

/**
 * Bekleme süresi dolmuş tüm silme taleplerini sonlandırır. Cron ve oturum durumu kontrolü
 * tarafından çağrılır; idempotenttir (deletedAt dolu satırlar yeniden işlenmez).
 */
export async function finalizeDueDeletions(limit = 200): Promise<number> {
  const cutoff = new Date(Date.now() - ACCOUNT_DELETION_GRACE_MS);
  const due = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(
      and(
        isNotNull(schema.user.deletionRequestedAt),
        lt(schema.user.deletionRequestedAt, cutoff),
        isNull(schema.user.deletedAt),
      ),
    )
    .limit(limit);

  for (const row of due) {
    await finalizeAccount(row.id, { selfService: true, scheduled: true });
  }
  return due.length;
}
