import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Mesajlaşma (Modül 7). Hiçbir tabloda DÜZ METİN mesaj yoktur: gönderilen metin sunucuda AES-256-GCM
 * ile şifrelenir ve `messages.ciphertext` içinde `v1.<iv>.<tag>.<veri>` biçiminde saklanır
 * (bkz. apps/web/lib/community/message-crypto.ts). Çözme yalnızca konuşmanın taraflarına yapılır.
 *
 * `devices` / `one_time_prekeys` tabloları ESKİ cihaz-bazlı anahtar modelinden kalmıştır; yeni akış
 * bunları kullanmaz (kullanıcı anahtar üretmez, cihaz sınırı yoktur). Veri kaybı olmasın diye silinmedi.
 */

/** Bir kullanıcının bir cihazı. Her cihazın kendi uzun ömürlü kimlik anahtar çifti vardır (özel anahtar cihazda kalır). */
export const device = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    label: text("label"), // "iPhone 15", "Chrome — Windows" gibi kullanıcı dostu ad
    /**
     * Cihazın AÇIK anahtarı (SÜRÜM 1: ham X25519, base64 — bkz. packages/shared/src/e2ee-v1.ts ve ADR 0018).
     * Özel anahtar cihazda kalır, sunucuya ASLA gönderilmez.
     */
    identityKeyPublic: text("identity_key_public").notNull(),
    /** X3DH/Signal alanları: sürüm 1'de KULLANILMAZ (boş). İleride Signal tabanlı sürüme geçilirse doldurulur. */
    signedPrekeyPublic: text("signed_prekey_public"),
    signedPrekeySignature: text("signed_prekey_signature"),
    signedPrekeyId: integer("signed_prekey_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [index("devices_user_idx").on(table.userId)],
);

/** Tek kullanımlık ön anahtarlar (X3DH). Sürüm 1'de KULLANILMAZ. Biri kullanılınca `usedAt` doldurulur, asla tekrar verilmez. */
export const oneTimePrekey = pgTable(
  "one_time_prekeys",
  {
    deviceId: uuid("device_id")
      .notNull()
      .references(() => device.id, { onDelete: "cascade" }),
    keyId: integer("key_id").notNull(),
    publicKey: text("public_key").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.deviceId, table.keyId] }),
    index("prekeys_device_unused_idx").on(table.deviceId, table.usedAt),
  ],
);

export const conversation = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** `true`: grup (Faz 7). Faz 5 kapsamı yalnızca 1:1'dir. */
    isGroup: boolean("is_group").notNull().default(false),
    title: text("title"), // yalnızca grup için
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  () => [],
);

export const conversationMember = pgTable(
  "conversation_members",
  {
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Mesaj isteği kabul edilene kadar `true`; bkz. Modül 6 `canSendDirectMessage`. */
    pending: boolean("pending").notNull().default(false),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    /** Bu kullanıcının bu ana kadar okuduğu son mesajın sırası (okundu bilgisi). */
    lastReadSeq: integer("last_read_seq").notNull().default(0),
    /** Bu kullanıcının cihazına ulaşan son mesajın sırası (teslim bilgisi). */
    lastDeliveredSeq: integer("last_delivered_seq").notNull().default(0),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    typingAt: timestamp("typing_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.conversationId, table.userId] }),
    index("conversation_members_user_idx").on(table.userId),
  ],
);

/**
 * Şifreli mesaj. `ciphertext` istemcide üretilir; sunucu onu ASLA çözemez. `seq`, konuşma içinde
 * artan bir sıra numarasıdır (uygulama tarafında atomik artırılır) — okundu bilgisi ve realtime
 * senkron bunun üzerine kurulur.
 */
export const message = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    /** Signal protokolü zarfı: { type, body } base64 — biçim İSTEMCİ kütüphanesine aittir, sunucu içeriğini bilmez. */
    ciphertext: text("ciphertext").notNull(),
    /** Yanıtlanan mesaj (alıntı). Silinen mesajın yanıtı `null`a düşer, mesajın kendisi kalır. */
    replyToId: uuid("reply_to_id").references((): AnyPgColumn => message.id, {
      onDelete: "set null",
    }),
    animeId: integer("anime_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Düzenlendiği an; `null` ise hiç düzenlenmedi. Yalnızca gönderen düzenleyebilir. */
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Kaybolan mesaj (Modül 7). Dolduğunda bir temizlik işi satırı siler (Faz 6+). */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("messages_conversation_seq_uq").on(table.conversationId, table.seq),
    index("messages_conversation_created_idx").on(table.conversationId, table.createdAt),
    index("messages_reply_to_idx").on(table.replyToId),
  ],
);

/**
 * Mesaj tepkisi (Faz 11). Bir kullanıcı bir mesaja aynı emojiyi bir kez bırakır; aynı emojiyi
 * tekrar göndermek tepkiyi kaldırır. Emoji listesi `packages/shared/src/messaging.ts` içindedir.
 */
export const messageReaction = pgTable(
  "message_reactions",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => message.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.messageId, table.userId, table.emoji] }),
    index("message_reactions_message_idx").on(table.messageId),
  ],
);
