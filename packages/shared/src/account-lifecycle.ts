/**
 * Hesap silme yaşam döngüsü sabitleri ve hesapları.
 *
 * Silme talebi anında hesap kaldırılmaz: kullanıcıya `ACCOUNT_DELETION_GRACE_DAYS` günlük
 * geri alma süresi tanınır. Süre dolunca hesap otomatik olarak anonimleştirilir.
 */
export const ACCOUNT_DELETION_GRACE_DAYS = 14;
export const ACCOUNT_DELETION_GRACE_MS = ACCOUNT_DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000;

/** Talebe göre planlanan kalıcı silme anı; geçersiz girdide null. */
export function deletionDeadline(requestedAt: Date | string | null | undefined): Date | null {
  if (!requestedAt) return null;
  const date = requestedAt instanceof Date ? requestedAt : new Date(requestedAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + ACCOUNT_DELETION_GRACE_MS);
}

export interface DeletionRemaining {
  /** Kalıcı silmeye kalan toplam süre (ms). 0 veya altı süre doldu demektir. */
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  expired: boolean;
  scheduledAt: Date | null;
}

/**
 * Silme sürecindeki hesap için kalan süre. `now` verilmezse şu an kullanılır.
 * Süre dolduysa `expired: true` döner ve tüm alanlar sıfırdır.
 */
export function deletionRemaining(
  requestedAt: Date | string | null | undefined,
  now: Date = new Date(),
): DeletionRemaining {
  const scheduledAt = deletionDeadline(requestedAt);
  if (!scheduledAt) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, expired: false, scheduledAt: null };
  }
  const diff = scheduledAt.getTime() - now.getTime();
  if (diff <= 0) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, expired: true, scheduledAt };
  }
  const totalMinutes = Math.floor(diff / 60_000);
  return {
    totalMs: diff,
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor((totalMinutes % (60 * 24)) / 60),
    minutes: totalMinutes % 60,
    expired: false,
    scheduledAt,
  };
}
