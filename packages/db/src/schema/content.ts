import { boolean, index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Blog yazıları (Blog Yazarı rolü: `blog.publish`). Gövde, sınırlı bir Markdown alt kümesidir
 * (`parseMarkdown`); arayüz React ile basar, ham HTML yoktur. Yayınlanmamış (`draft`) yazılar herkese kapalıdır.
 */
export const blogPost = pgTable(
  "blog_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    body: text("body").notNull(),
    /** draft | published */
    status: text("status").notNull().default("draft"),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("blog_posts_status_published_idx").on(table.status, table.publishedAt)],
);

/** Site genelinde üstte görünen duyuru çubuğu. Aynı anda en yeni etkin (ve süresi dolmamış) duyuru gösterilir. */
export const announcement = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  message: text("message").notNull(),
  /** info | warning */
  tone: text("tone").notNull().default("info"),
  linkHref: text("link_href"),
  linkLabel: text("link_label"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Duyuru popup'ı kullanıcı başına BİR KEZ gösterilir ve kalıcıdır: kapatma kaydı veritabanında
 * tutulur. Cihaz ya da tarayıcı değişse, localStorage temizlense de popup yeniden açılmaz.
 */
export const announcementDismissal = pgTable(
  "announcement_dismissals",
  {
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcement.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.announcementId, table.userId] })],
);

/** Özellik bayrakları (acil kapatma). Satır yoksa `FEATURE_FLAGS[key].default` geçerlidir. */
export const featureFlag = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
