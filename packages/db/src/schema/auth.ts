import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Profil bağlantısı (Modül 10). Doğrulama `@serialanime/shared` içindeki normalize fonksiyonunda. */
export interface ProfileSocialLinkValue {
  label: string;
  url: string;
}

/**
 * Better Auth çekirdek tabloları + username eklentisi + SerialAnime alanları.
 *
 * ÖNEMLİ: Better Auth şema biçimini sürümler arasında değiştirebilir. Kaynak doğruluk
 * `pnpm auth:generate` çıktısıdır. Bu dosya onunla karşılaştırılıp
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
  /**
   * Google ile gelen yeni hesaplar doğum tarihi/kullanıcı adı OLMADAN oluşur: bu bayrak `false` iken hesap platformda
   * kimliksiz sayılır (`sessionUserFromHeaders`) ve `/hesabi-tamamla` akışı zorunludur. Mevcut e-posta hesapları `true`.
   */
  onboardingCompleted: boolean("onboarding_completed").notNull().default(true),
  /**
   * Hesap dondurma (kullanıcı kendi hesabını geçici olarak kapatır). Dolu ise oturum açık olsa da
   * içerik gösterilmez; kullanıcı tek dokunuşla dondurabilir/çözebilir. Silme değildir: veriler kalır.
   */
  frozenAt: timestamp("frozen_at", { withTimezone: true }),
  /** Hesap silme talebi oluşturulduğu an. Doluysa kullanıcı özel durum ekranı görür. */
  deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
  /** Hesap kalıcı olarak silindiğinde doldurulur; satır, geçmiş içerik "Silinen Kullanıcı" görünsün diye korunur. */
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  /** Profilde gösterilen en sevilen anime (isteğe bağlı). */
  favoriteAnimeId: integer("favorite_anime_id"),

  // Sosyal graf (Modül 6). Gizli hesapta gönderiler yalnızca onaylı takipçilere görünür.
  isPrivate: boolean("is_private").notNull().default(false),
  bio: text("bio"),
  // Modül 10 — vitrindeki sosyal bağlantılar (en fazla 4, yalnızca https).
  socialLinks: jsonb("social_links").$type<ProfileSocialLinkValue[]>().notNull().default(sql`'[]'::jsonb`),
  // Modül 8/14: kapatılınca profilde yeşil çevrimiçi noktası hiç gösterilmez (Instagram tarzı gizlilik anahtarı).
  showOnlineStatus: boolean("show_online_status").notNull().default(true),

  // Modül 14 — oynatıcı tercihleri. Gerçek oynatıcı bağlanınca (Faz 9) bu ayarlara göre davranır.
  autoSkipIntro: boolean("auto_skip_intro").notNull().default(false),
  autoplayNextEpisode: boolean("autoplay_next_episode").notNull().default(true),

  // Modül 15 — aylık Wrapped'ı profilinde herkese açık gösterme tercihi.
  wrappedPublic: boolean("wrapped_public").notNull().default(false),

  /**
   * Kayıt sonrası onboarding'de seçilen türler (AniList tür adları). Öneri motorunun soğuk
   * başlangıcını besler: kütüphanesi boş kullanıcıya yalnızca trend listesi yerine zevkine
   * yakın başlıklar gösterilir.
   */
  preferredGenres: jsonb("preferred_genres").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  /** Tercih adımı tamamlandı ya da atlandı; dolu ise kullanıcı bir daha onboarding'e alınmaz. */
  genrePreferencesAt: timestamp("genre_preferences_at", { withTimezone: true }),

  // Modül 7 — bildirim tercihleri (kategori bazlı). Kapalı kategori listede ve okunmamış sayısında görünmez.
  notifyFollows: boolean("notify_follows").notNull().default(true),
  notifyLikes: boolean("notify_likes").notNull().default(true),
  notifyReplies: boolean("notify_replies").notNull().default(true),
  notifyReposts: boolean("notify_reposts").notNull().default(true),
  notifyMentions: boolean("notify_mentions").notNull().default(true),
  notifySystem: boolean("notify_system").notNull().default(true),

  // Capacitor — cihaz push bildirimi (FCM/APNs) token'ı ve platformu. Boş ise bu kullanıcıya push gönderilmez.
  pushToken: text("push_token"),
  pushPlatform: text("push_platform"), // "ios" | "android" | null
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

/** Geçiş anahtarları (WebAuthn). Alan adları `@better-auth/passkey` eklentisinin beklediği şemadır. */
export const passkey = pgTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: timestamp("created_at", { withTimezone: true }),
    aaguid: text("aaguid"),
  },
  (table) => [
    index("passkey_user_idx").on(table.userId),
    index("passkey_credential_idx").on(table.credentialID),
  ],
);
