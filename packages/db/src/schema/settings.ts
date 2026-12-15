import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Panelden yönetilen site ayarları (anahtar → değer). Değerler düz metin olarak tutulur;
 * doğrulama ve varsayılanlar `apps/web/lib/admin/settings.ts` içindeki şemadan gelir.
 */
export const siteSetting = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
