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

/** Wrapped'ın açık olduğu son gün sayısı (ayın son bir haftası). */
export const WRAPPED_WINDOW_DAYS = 7;

export interface WrappedWindow {
  periodKey: string;
  /** Wrapped'ın açıldığı an (ayın son 7 gününün başlangıcı). */
  opensAt: Date;
  /** Ayın bittiği an (bu andan sonra yeni ayın penceresi geçerli). */
  closesAt: Date;
  isOpen: boolean;
  /** Açılmaya kalan süre (açıksa 0). */
  msUntilOpen: number;
  /** Pencerenin kalan süresi (kapalıysa 0). */
  msRemaining: number;
}

/**
 * Wrapped yalnızca ayın son 7 gününde görüntülenebilir ve o anki ayı özetler.
 * Tüm hesaplar UTC'dir; özet hesabı da UTC aralığıyla çalışır.
 */
export function wrappedWindow(date: Date = new Date()): WrappedWindow {
  const periodKey = monthKeyFor(date);
  const { end } = monthRangeFor(periodKey);
  const opensAt = new Date(end.getTime() - WRAPPED_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const isOpen = date >= opensAt && date < end;

  return {
    periodKey,
    opensAt,
    closesAt: end,
    isOpen,
    msUntilOpen: isOpen ? 0 : Math.max(opensAt.getTime() - date.getTime(), 0),
    msRemaining: isOpen ? Math.max(end.getTime() - date.getTime(), 0) : 0,
  };
}

/** Bir önceki ayın anahtarı (geçmiş dönem bağlantıları için). */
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
