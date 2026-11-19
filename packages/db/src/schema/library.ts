import { boolean, index, integer, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

/**
 * Kullanıcının bir animeyle ilişkisi (Modül 4): izleme durumu, ilerleme, puan, beğeni, kaydet.
 * Bir kullanıcı-anime çifti için TEK satır. Durum boş olabilir (yalnızca beğeni/kaydet/puan verilmiş olabilir).
 */
export const libraryEntry = pgTable(
  "library_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),

    /** watching | completed | planned | on_hold | dropped (bkz. @serialanime/shared LIBRARY_STATUSES) */
    status: text("status"),
    episodesWatched: integer("episodes_watched").notNull().default(0),
    /** Yarım yıldız adımı: 1 (0,5★) … 10 (5★). Kayan nokta hatası olmaması için tamsayı. */
    ratingHalfSteps: smallint("rating_half_steps"),
    liked: boolean("liked").notNull().default(false),
    saved: boolean("saved").notNull().default(false),
    /** Modül 10 — profilde sabitlenen anime sırası (1..3). Boşsa vitrinde görünmez. */
    showcasePosition: smallint("showcase_position"),

    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("library_user_anime_uq").on(table.userId, table.animeId),
    index("library_anime_idx").on(table.animeId),
    index("library_user_status_idx").on(table.userId, table.status),
    index("library_user_showcase_idx").on(table.userId, table.showcasePosition),
  ],
);
