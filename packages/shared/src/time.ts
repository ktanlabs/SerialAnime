const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/**
 * "az önce", "5 dk önce", "3 sa önce", "2 gün önce"; bir haftadan eskisi için "12 Eyl 2026".
 * Saat dilimine bağlı değildir (yalnızca fark hesaplanır); tarih biçimi UTC'ye göre verilir.
 */
export function relativeTimeTr(iso: string, nowMs: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";

  const seconds = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (seconds < 45) return "az önce";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${Math.max(minutes, 1)} dk önce`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;

  const date = new Date(then);
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
