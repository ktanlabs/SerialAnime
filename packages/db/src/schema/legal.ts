import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * DMCA 17 U.S.C. § 512(c)(3) bildirimleri (Modül 19). Yalnızca formun gerektirdiği yasal asgari
 * alanlar saklanır. `status`: pending → accepted (içerik kaldırıldı) | rejected | counter_noticed
 * (karşı bildirim geldi). Anonim gönderilebilir (`reporterId` yok) — şikayetçi hesap sahibi olmak
 * zorunda değildir.
 */
export const dmcaRequest = pgTable(
  "dmca_requests",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    complainantName: text("complainant_name").notNull(),
    complainantEmail: text("complainant_email").notNull(),
    copyrightedWork: text("copyrighted_work").notNull(),
    infringingLocation: text("infringing_location").notNull(),
    signature: text("signature").notNull(),
    status: text("status").notNull().default("pending"),
    counterNotice: text("counter_notice"),
    handledBy: text("handled_by").references(() => user.id, { onDelete: "set null" }),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("dmca_requests_status_idx").on(table.status, table.createdAt)],
);

/** Hata bildirimleri (Modül 19). Anonim gönderilebilir; sürüm/derleme otomatik yakalanır. */
export const bugReport = pgTable(
  "bug_reports",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    pageUrl: text("page_url").notNull(),
    appVersion: text("app_version"),
    buildId: text("build_id"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bug_reports_status_idx").on(table.status, table.createdAt)],
);
