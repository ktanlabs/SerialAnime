import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * QR ile cihaz eşleştirme (TV → telefon).
 *
 * Akış:
 *  1. TV `/tv/esle` sayfasında tek kullanımlık bir eşleştirme anahtarı üretir; ekranda QR görünür.
 *  2. Telefon (girişli) QR'ı açar, onaylar. Telefonun oturum çerezi bu satıra geçici olarak yazılır.
 *  3. TV birkaç saniyede bir sorar; onay geldiğinde çerez TV'ye aktarılır ve satır SİLİNİR.
 *
 * Satır ömrü kısadır (10 dakika) ve tek kullanımlıktır. Oturum çerezi yalnızca aktarım anına
 * kadar tutulur; TV aldığında kayıt yok edilir.
 */
export const devicePairing = pgTable(
  "device_pairings",
  {
    id: text("id").primaryKey(),
    /** Eşleştirme anahtarının SHA-256 özeti (ham anahtar yalnızca QR'da ve TV'de bulunur). */
    secretHash: text("secret_hash").notNull().unique(),
    /** Elle girilebilen 6 haneli kod (QR okutulamazsa). */
    userCode: text("user_code").notNull(),
    /** pending → approved */
    status: text("status").notNull().default("pending"),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    sessionCookieName: text("session_cookie_name"),
    sessionCookieValue: text("session_cookie_value"),
    deviceLabel: text("device_label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (table) => [index("device_pairings_expires_idx").on(table.expiresAt)],
);
