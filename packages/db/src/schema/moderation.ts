import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Rapor kuyruğu (Modül 5/16). `targetType`/`targetId`: hedefin türü ve kimliği — ayrı bir tabloya
 * yabancı anahtarla bağlanmak yerine serbest metinle tutulur (`post`/`comment`/`user`/`list` gibi
 * birden çok tabloyu tek bir kuyrukta toplamak için; görevlerdeki/rozetlerdeki desenle tutarlı).
 */
export const report = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull(),
    note: text("note"),
    status: text("status").notNull().default("pending"),
    handledBy: text("handled_by").references(() => user.id, { onDelete: "set null" }),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("reports_status_created_idx").on(table.status, table.createdAt),
    index("reports_target_idx").on(table.targetType, table.targetId),
  ],
);

/** Kullanıcı yaptırımları (Modül 16 — ceza kademesi). `revokedAt` dolarsa yaptırım erken kaldırılmış demektir. */
export const userSanction = pgTable(
  "user_sanctions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    reason: text("reason").notNull(),
    issuedBy: text("issued_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: text("revoked_by").references(() => user.id, { onDelete: "set null" }),
    /** Ban itirazı: null = itiraz yok, pending = inceleniyor, approved = kabul, rejected = ret. */
    appealStatus: text("appeal_status"),
    appealMessage: text("appeal_message"),
    appealSubmittedAt: timestamp("appeal_submitted_at", { withTimezone: true }),
    appealReviewedAt: timestamp("appeal_reviewed_at", { withTimezone: true }),
    appealReviewedBy: text("appeal_reviewed_by").references(() => user.id, { onDelete: "set null" }),
    appealReviewNote: text("appeal_review_note"),
  },
  (table) => [index("user_sanctions_user_idx").on(table.userId)],
);
