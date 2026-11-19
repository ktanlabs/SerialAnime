/**
 * Anime Streak — gün hesabının TEK kaynağı.
 *
 * Gün yalnızca sabit bir saat diliminde (`Europe/Istanbul`) hesaplanır: istemcinin saatini ya da
 * saat dilimini değiştirmek seriyi ne uzatır ne sıfırlar. Web, mobil ve TV aynı fonksiyonları
 * kullandığı için "gün" her yerde aynı anda döner.
 */
export const STREAK_TIME_ZONE = "Europe/Istanbul";

const DAY_MS = 86_400_000;

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: STREAK_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const weekdayFormatter = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", weekday: "short" });

/** "2026-11-17" — seri gününün anahtarı. */
export function streakDayKey(date: Date = new Date()): string {
  return dayFormatter.format(date);
}

/** Gün anahtarının 1970-01-01'den bu yana gün sayısı. */
export function streakDayNumber(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return Math.floor(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / DAY_MS);
}

/** Gün anahtarını `days` kadar kaydırır (ay/yıl sınırları ve yaz saati sorun değil). */
export function shiftStreakDayKey(key: string, days: number): string {
  return new Date((streakDayNumber(key) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Gün anahtarının kısa hafta günü ("Pzt", "Sal"…). */
export function streakWeekday(key: string): string {
  // Gün ortası (12:00 UTC): saat dilimi kayması haftanın gününü değiştirmez.
  return weekdayFormatter.format(new Date(streakDayNumber(key) * DAY_MS + DAY_MS / 2));
}

export interface StreakDay {
  day: string;
  weekday: string;
  active: boolean;
  today: boolean;
}

export interface StreakSummary {
  current: number;
  longest: number;
  totalDays: number;
  todayActive: boolean;
  /** Dün aktif, bugün değil: gün bitmeden izlenmezse seri sıfırlanır. */
  atRisk: boolean;
  /** Son 7 gün; en sonda bugün. */
  week: StreakDay[];
}

/** Son yedi günü (en sonda bugün) aktif gün kümesinden üretir. */
export function buildStreakWeek(today: string, activeDays: ReadonlySet<string>): StreakDay[] {
  const week: StreakDay[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = shiftStreakDayKey(today, -offset);
    week.push({ day, weekday: streakWeekday(day), active: activeDays.has(day), today: day === today });
  }
  return week;
}

/** Serinin bugünkü durumu: yeni, sürüyor, risk altında ya da bozulmuş. */
export type StreakState = "new" | "active" | "at-risk" | "broken";

export function streakState(summary: Pick<StreakSummary, "current" | "totalDays" | "todayActive">): StreakState {
  if (summary.todayActive) return "active";
  if (summary.current > 0) return "at-risk";
  return summary.totalDays > 0 ? "broken" : "new";
}

/** Bir sonraki haftalık eşiğe kalan gün (7, 14, 21…). */
export function streakMilestoneIn(current: number): number {
  return 7 - (Math.max(current, 0) % 7);
}

/** Günlük ilk giriş karşılaması: yalnızca o gün ilk kez gösterilir. */
export interface StreakWelcomePayload {
  /** Karşılamanın ait olduğu gün anahtarı. */
  day: string;
  summary: StreakSummary;
  state: StreakState;
  nextMilestoneIn: number;
}

/** `welcome: null` → bugünkü karşılama zaten gösterildi. */
export interface StreakWelcomeResponse {
  welcome: StreakWelcomePayload | null;
}
