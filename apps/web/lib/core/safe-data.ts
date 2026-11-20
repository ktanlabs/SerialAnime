import { withTimeout } from "./with-timeout";

/**
 * Bir liste okuması için üst sınır. Sorgu bu sürede dönmezse sayfa iskelette kalmaz;
 * bölüm tasarlanmış boş durumunu gösterir (prompt: her bölümün boş/hata durumu olmalı).
 */
export const LIST_TIMEOUT_MS = 4_000;

/**
 * Liste döndüren okumaların ortak sarmalayıcısı.
 *
 * Davranış: sonuç `ms` içinde gelirse o liste, gelmezse/hata verirse **boş liste**. Boş liste
 * ekranda "burada henüz bir şey yok" metnini açar — kullanıcıya ne olduğunu söyleyen bir durum,
 * sonsuza kadar yanıp sönen gri kutulardan iyidir. Tek tek `.catch(() => [])` yazmak yerine
 * tek kural: veri sayfayı kilitleyemez.
 */
export async function safeList<T>(promise: Promise<T[]>, ms: number = LIST_TIMEOUT_MS): Promise<T[]> {
  return (await withTimeout(promise, ms)) ?? [];
}
