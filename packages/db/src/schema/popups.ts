import { boolean, index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Yönetim panelinden yayınlanan zengin popup (görsel, buton, renk).
 *
 * Duyuru çubuğundan (`announcements`) ayrıdır: duyuru sürekli görünür, popup ise
 * kullanıcı başına BİR KEZ açılır. "Görüldü" bilgisi `popup_seen` tablosunda kalıcıdır;
 * oturum kapansa da, cihaz değişse de aynı popup tekrar gösterilmez.
 */
export const appPopup = pgTable(
  "app_popups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** Dış https adresi ya da site içi /yol. Boşsa görsel alanı çizilmez. */
    imageUrl: text("image_url"),
    buttonLabel: text("button_label"),
    buttonHref: text("button_href"),
    /** primary | sakura | mikan | ink */
    accent: text("accent").notNull().default("primary"),
    active: boolean("active").notNull().default(true),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("app_popups_active_idx").on(table.active, table.createdAt)],
);

/** Popup'ı gören kullanıcı. Birincil anahtar popup+kullanıcı: bir kez yazılır, artmaz. */
export const popupSeen = pgTable(
  "popup_seen",
  {
    popupId: uuid("popup_id")
      .notNull()
      .references(() => appPopup.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.popupId, table.userId] })],
);
