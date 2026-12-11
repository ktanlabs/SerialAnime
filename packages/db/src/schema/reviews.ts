import { index, integer, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

/**
 * Anime eleştirisi: kullanıcı başına anime başına tek kayıt.
 * Puan 1–10 tam sayıdır; metin düz metindir. Ortalama ve liste bu tablodan okunur.
 */
export const animeReview = pgTable(
  "anime_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 1–10. */
    score: smallint("score").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("anime_reviews_user_idx").on(table.animeId, table.userId),
    index("anime_reviews_anime_idx").on(table.animeId, table.updatedAt),
  ],
);
