/**
 * Mevsimsel tema penceresi. Yılbaşı teması yalnızca belirli tarih aralığında ("auto" tercihte)
 * kendiliğinden açılır; sezon dışında normal tasarıma sorunsuz dönülür.
 */
export const NEW_YEAR_WINDOW = { startMonth: 12, startDay: 15, endMonth: 1, endDay: 6 } as const;

/** Verilen yerel tarih yılbaşı teması penceresinde mi? (15 Aralık – 6 Ocak dahil) */
export function isNewYearSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (month === NEW_YEAR_WINDOW.startMonth) return day >= NEW_YEAR_WINDOW.startDay;
  if (month === NEW_YEAR_WINDOW.endMonth) return day <= NEW_YEAR_WINDOW.endDay;
  return false;
}
