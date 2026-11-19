import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Anime Streak (gün bazlı seri). Kullanıcı başına TEK satır.
 *
 * Gün hesabı sunucuda ve sabit bir saat diliminde yapılır (`Europe/Istanbul`): istemcinin
 * saatini ya da saat dilimini değiştirmek seriyi ne uzatır ne sıfırlar. `lastActiveDay`
 * "YYYY-MM-DD" biçiminde o günün anahtarıdır.
 */
export const userStreak = pgTable("user_streaks", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Ardışık aktif gün sayısı (bugün henüz aktif değilse düne kadar olan). */
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  /** Toplam aktif gün sayısı (seri bozulsa da artmaya devam eder). */
  totalDays: integer("total_days").notNull().default(0),
  /** Son aktif günün anahtarı: "2026-11-17". */
  lastActiveDay: text("last_active_day"),
  /**
   * Günlük karşılamanın en son gösterildiği gün ("2026-11-17"). Gün değişince istemci
   * bir kez karşılama alır; cihaz değişse bile aynı gün ikinci kez gösterilmez.
   */
  lastWelcomeDay: text("last_welcome_day"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
