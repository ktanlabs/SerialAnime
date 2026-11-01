import { boolean, index, integer, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Aylık Wrapped özeti (Modül 15). `periodKey`: "2026-09". Her kullanıcı-dönem çifti için TEK satır;
 * ilk istekte hesaplanıp burada önbelleğe alınır (bkz. apps/web/lib/engagement/wrapped.ts) — her sayfa
 * ziyaretinde ağır sorgu tekrarlanmaz. `topAnimeIds` en fazla 3 öğe, popülerlik sırasıyla.
 */
export const wrappedSummary = pgTable(
  "wrapped_summaries",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    periodKey: text("period_key").notNull(),
    episodesWatched: integer("episodes_watched").notNull(),
    hoursWatched: real("hours_watched").notNull(),
    topGenre: text("top_genre"),
    topAnimeIds: integer("top_anime_ids").array().notNull(),
    mostActiveWeekday: integer("most_active_weekday"), // 0 = Pazartesi … 6 = Pazar
    streakDays: integer("streak_days").notNull(),
    xpEarned: integer("xp_earned").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("wrapped_summaries_user_period_uq").on(table.userId, table.periodKey),
    index("wrapped_summaries_period_idx").on(table.periodKey),
  ],
);
