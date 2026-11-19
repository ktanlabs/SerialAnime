import { index, integer, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * XP/Kredi ekonomisi (Modül 9). İKİ AYRI append-only defter:
 *  - `xp_events`: yalnızca SEVİYE için, asla harcanmaz, asla silinmez.
 *  - `credit_ledger`: markette HARCANIR; pozitif satır kazanç, negatif satır harcama.
 * Her ikisi de `idempotencyKey` ile korunur — aynı olay iki kez XP/Kredi üretemez
 * (ör. aynı bölümü tekrar %80 izlemek tekrar ödül vermez). Toplam, SORGUYLA hesaplanır (sayaç
 * sütunu yok) — defter tek doğruluk kaynağıdır.
 */
export const xpEvent = pgTable(
  "xp_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    /** "post_created" | "episode_watched" | "quest:<id>" | "invite_bonus" ... — insan-okur kaynak etiketi. */
    source: text("source").notNull(),
    /** Aynı olayın iki kez ödül üretmesini engeller, ör. "episode_watched:userId:animeId:12". */
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("xp_events_idempotency_uq").on(table.idempotencyKey),
    index("xp_events_user_idx").on(table.userId, table.createdAt),
  ],
);

export const creditLedgerEntry = pgTable(
  "credit_ledger",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Kazançta pozitif, harcamada negatif. */
    amount: integer("amount").notNull(),
    source: text("source").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("credit_ledger_idempotency_uq").on(table.idempotencyKey),
    index("credit_ledger_user_idx").on(table.userId, table.createdAt),
  ],
);

/** Günlük/haftalık görev sayaçları için basit olay günlüğü — ilerleme `user_quests`'te, ham sayım burada. */
export const questEventLog = pgTable(
  "quest_event_log",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("quest_event_log_idempotency_uq").on(table.idempotencyKey)],
);

/** Görev ilerlemesi. `periodKey`: onboarding için sabit "all", günlük/haftalık için tarih/hafta anahtarı. */
export const userQuest = pgTable(
  "user_quests",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    questId: text("quest_id").notNull(),
    periodKey: text("period_key").notNull(),
    progress: integer("progress").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.questId, table.periodKey] }),
    index("user_quests_user_idx").on(table.userId),
  ],
);

export const purchase = pgTable(
  "purchases",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull(),
    pricePaidCredits: integer("price_paid_credits").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("purchases_user_item_uq").on(table.userId, table.itemId),
    index("purchases_user_idx").on(table.userId),
  ],
);

/** Kullanıcının şu an KULLANDIĞI (kuşandığı) öğeler — sahip olmak ile giymek ayrıdır. */
export const equippedItem = pgTable(
  "equipped_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    itemId: text("item_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.kind] })],
);

/**
 * Kazanılan rozetler. `badgeId`, `packages/shared/src/badges.ts`'teki tanımlara SERBEST METİNLE
 * referans verir (görevlerdeki `questId` gibi) — ayrı bir `badges` tablosu YOK, tanım kod içinde sabit.
 */
export const userBadge = pgTable(
  "user_badges",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    badgeId: text("badge_id").notNull(),
    /** Modül 10 — profilde sabitlenen rozet sırası (1..3). Boşsa vitrinde görünmez. */
    showcasePosition: smallint("showcase_position"),
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.badgeId] }),
    index("user_badges_showcase_idx").on(table.userId, table.showcasePosition),
  ],
);

/** Bir kullanıcının paylaşılabilir davet kodu. Lazımda (ilk istekte) üretilir. */
export const invite = pgTable("invites", {
  code: text("code").primaryKey(),
  inviterId: text("inviter_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Bir davetin kullanıldığı KESİN an. `invitedUserId` PRIMARY KEY: bir kullanıcı yalnızca bir kez
 * "davet edildi" sayılabilir (kendi hesabını sonradan başka bir kodla ilişkilendiremez).
 */
export const inviteRedemption = pgTable(
  "invite_redemptions",
  {
    invitedUserId: text("invited_user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("invite_redemptions_inviter_idx").on(table.inviterId)],
);
