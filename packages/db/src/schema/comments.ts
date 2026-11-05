import { type AnyPgColumn, boolean, index, integer, pgTable, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

/**
 * Anime ve bölüm yorumları (Modül 4). `episodeNumber` null ise yorum animenin geneline aittir.
 * Silme YUMUŞAKTIR (`deletedAt`): yanıtları olan yorumun yerinde "silindi" görünür, veri moderasyon için saklanır.
 * Metin düz metindir; arayüz React ile kaçışlayarak basar (ham HTML yok).
 */
export const comment = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => comment.id, { onDelete: "cascade" }),
    /** 0 = ana yorum. Sınır `COMMENT_MAX_DEPTH`. */
    depth: smallint("depth").notNull().default(0),
    body: text("body").notNull(),
    isSpoiler: boolean("is_spoiler").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("comments_thread_idx").on(table.animeId, table.episodeNumber, table.createdAt),
    index("comments_parent_idx").on(table.parentId),
    index("comments_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** Yorum beğenisi: bir kullanıcı bir yorumu en fazla bir kez beğenebilir (birleşik birincil anahtar). */
export const commentLike = pgTable(
  "comment_likes",
  {
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comment.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.commentId, table.userId] })],
);
