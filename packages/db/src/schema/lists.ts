import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

/**
 * Özel listeler (Modül 4). Görünürlük: private (yalnızca sahibi) | public.
 * Herkese açık listeler de izleyicinin 18+ filtresinden geçer; kullanıcı içeriği moderasyon (Faz 7) gelene kadar noindex.
 */
export const customList = pgTable(
  "custom_lists",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    visibility: text("visibility").notNull().default("private"),
    /** Modül 10 — profilde sabitlenen liste. Kullanıcı başına tek liste (API uygular). */
    pinned: boolean("pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("custom_lists_user_idx").on(table.userId, table.updatedAt)],
);

export const customListItem = pgTable(
  "custom_list_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    listId: integer("list_id")
      .notNull()
      .references(() => customList.id, { onDelete: "cascade" }),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    /** 0'dan başlayan sıra. Sıralama isteğinde tüm liste birlikte yeniden yazılır. */
    position: integer("position").notNull(),
    note: text("note"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("custom_list_items_list_anime_uq").on(table.listId, table.animeId),
    index("custom_list_items_list_pos_idx").on(table.listId, table.position),
  ],
);

/** Bölüm bazlı izleme ilerlemesi (saniye). Oynatıcı bağlandığında yazılır; "izlendi" eşiği %80. */
export const watchProgress = pgTable(
  "watch_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    positionSec: integer("position_sec").notNull(),
    durationSec: integer("duration_sec").notNull(),
    completed: boolean("completed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.animeId, table.episodeNumber] }),
    index("watch_progress_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);
