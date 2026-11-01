import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Better Auth çekirdek tabloları + username eklentisi + SerialAnime alanları.
 *
 * ÖNEMLİ: Better Auth şema biçimini sürümler arasında değiştirebilir. Kaynak doğruluk
 * `pnpm auth:generate` çıktısıdır (bkz. docs/adr/0003). Bu dosya onunla karşılaştırılıp
 * farklar giderilmeden migration üretilmemelidir.
 */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),

  // username eklentisi
  username: text("username").unique(),
  displayUsername: text("display_username"),

  // SerialAnime — yaş kapısı (Modül 18). Yalnızca doğum tarihi saklanır; yaş aralığı her okumada hesaplanır.
  birthDate: text("birth_date").notNull(), // "YYYY-AA-GG"
  adultContentEnabled: boolean("adult_content_enabled").notNull().default(false),

  // Sosyal graf (Modül 6). Gizli hesapta gönderiler yalnızca onaylı takipçilere görünür.
  isPrivate: boolean("is_private").notNull().default(false),
  bio: text("bio"),
  // Modül 8/14: kapatılınca profilde yeşil çevrimiçi noktası hiç gösterilmez (Instagram tarzı gizlilik anahtarı).
  showOnlineStatus: boolean("show_online_status").notNull().default(true),

  // Modül 14 — oynatıcı tercihleri. Gerçek oynatıcı bağlanınca (Faz 9) bu ayarlara göre davranır.
  autoSkipIntro: boolean("auto_skip_intro").notNull().default(false),
  autoplayNextEpisode: boolean("autoplay_next_episode").notNull().default(true),

  // Modül 15 — aylık Wrapped'ı profilinde herkese açık gösterme tercihi.
  wrappedPublic: boolean("wrapped_public").notNull().default(false),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);
