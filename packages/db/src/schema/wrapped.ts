import { index, integer, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";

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
    mostActiveWeekday: integer("most_active_weekday"),
    streakDays: integer("streak_days").notNull(),
    xpEarned: integer("xp_earned").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("wrapped_summaries_user_period_uq").on(table.userId, table.periodKey),
    index("wrapped_summaries_period_idx").on(table.periodKey),
  ],
);
