import { type AnyPgColumn, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { anime } from "./catalog";
import { user } from "./auth";

/**
 * Topluluk gönderileri (Modül 5). Faz 4 kapsamı: düz metin, yanıt, yeniden paylaşım (boost).
 * Alıntı (quote) ve medya Faz 5+'ta eklenecek. Silme yumuşaktır (`deletedAt`).
 */
export const post = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Yanıt ise ana gönderi; düz gönderi ise null. */
    parentId: uuid("parent_id").references((): AnyPgColumn => post.id, { onDelete: "cascade" }),
    /** Bu bir yeniden paylaşımsa (boost) orijinal gönderi; bu durumda `body` boştur. */
    repostOfId: uuid("repost_of_id").references((): AnyPgColumn => post.id, { onDelete: "cascade" }),
    animeId: integer("anime_id").references(() => anime.id, { onDelete: "set null" }),
    body: text("body").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("posts_author_created_idx").on(table.authorId, table.createdAt),
    index("posts_parent_idx").on(table.parentId),
    index("posts_repost_of_idx").on(table.repostOfId),
    // NULL repostOfId satırları birbiriyle çakışmaz (standart SQL: NULL ≠ NULL); yalnızca aynı kullanıcının
    // aynı gönderiyi iki kez repost etmesini engeller.
    uniqueIndex("posts_author_repost_uq").on(table.authorId, table.repostOfId),
  ],
);

export const postLike = pgTable(
  "post_likes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })],
);

export const postBookmark = pgTable(
  "post_bookmarks",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })],
);

/** Gönderiden çıkarılan "@kullanıcı_adı" bahsetmeleri (bildirim üretimi için). */
export const postMention = pgTable(
  "post_mentions",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    mentionedUserId: text("mentioned_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.mentionedUserId] }),
    index("post_mentions_user_idx").on(table.mentionedUserId),
  ],
);

export const notification = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "cascade" }),
    targetType: text("target_type"),
    targetId: text("target_id"),
    /** Moderasyon uyarısı, güvenlik ve sistem bildirimlerinde açıklama metni. */
    body: text("body"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
    index("notifications_user_unread_idx").on(table.userId, table.readAt),
  ],
);
