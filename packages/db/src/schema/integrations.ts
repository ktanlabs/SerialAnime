import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * MyAnimeList hesap bağlantısı (Modül 14). Yalnızca bağlantı bilgisi — liste İÇE AKTARMA/eşitleme
 * Faz 6 sonrasına bırakıldı (starter prompt bunu ayrı bir alt adım olarak tanımlıyor).
 *
 * DOĞRULANMADI: bu ortamda MyAnimeList'in gerçek OAuth uç noktalarına erişilemedi; alan adları ve
 * token yenileme akışı MAL'ın genel OAuth2 (PKCE) dokümantasyonuna göre yazıldı, dağıtımdan önce
 * güncel dokümanla karşılaştırılmalı (bkz. ADR 0011).
 */
export const malAccount = pgTable("mal_accounts", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  malUserId: text("mal_user_id").notNull(),
  malUsername: text("mal_username").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
});
