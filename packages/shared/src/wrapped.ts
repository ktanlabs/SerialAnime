const MONTH_NAMES_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

/** "2026-09". UTC ay sınırlarını kullanır (Wrapped hesaplaması da UTC aralığıyla çalışır). */
export function monthKeyFor(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export interface MonthRange {
  start: Date;
  end: Date; // dahil değil (exclusive)
}

/** "2026-09" → 1 Eylül 00:00 UTC'den 1 Ekim 00:00 UTC'ye kadar (bitiş hariç). */
export function monthRangeFor(periodKey: string): MonthRange {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey);
  if (!match) throw new Error(`Geçersiz dönem anahtarı: "${periodKey}" (beklenen biçim: 2026-09)`);
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  return { start: new Date(Date.UTC(year, month, 1)), end: new Date(Date.UTC(year, month + 1, 1)) };
}

export function monthLabelTr(periodKey: string): string {
  const { start } = monthRangeFor(periodKey);
  return `${MONTH_NAMES_TR[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
}

/** Bir önceki ayın anahtarı. Wrapped her zaman TAMAMLANMIŞ ayı gösterir (içinde bulunulan ay değil). */
export function previousMonthKey(date: Date = new Date()): string {
  const prev = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  return monthKeyFor(prev);
}

/**
 * "YYYY-AA-GG" günlerinden oluşan (sırasız, tekrarlı olabilir) bir listede en uzun ARDIŞIK gün
 * serisini bulur. Boş girdide 0 döner. Girdi değiştirilmez.
 */
export function longestConsecutiveRun(days: readonly string[]): number {
  if (days.length === 0) return 0;

  const unique = [...new Set(days)].sort();
  let longest = 1;
  let current = 1;

  for (let i = 1; i < unique.length; i += 1) {
    const prev = Date.parse(`${unique[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${unique[i]}T00:00:00Z`);
    const dayGap = Math.round((curr - prev) / 86_400_000);
    current = dayGap === 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
  }

  return longest;
}
