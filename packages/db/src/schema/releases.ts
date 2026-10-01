import { index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Yayınlanmış sürümler (Modül 17). Bir kayıt, admin panelinden "yayınla" denildiği ANIN kaydıdır:
 * `buildId`/`buildTime`, yayın sırasında ÇALIŞAN dağıtımın derleme kimliği ve zamanıdır. İstemciler
 * bunları kendi derlemeleriyle karşılaştırarak "Güncelleme geldi" ekranına karar verir
 * (bkz. `shouldPromptUpdate`). Kayıtlar değiştirilmez ya da silinmez.
 */
export const release = pgTable(
  "releases",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** "1.3.0" — benzersiz: iki yöneticinin aynı anda yayınlaması durumunda biri çakışma hatası alır. */
    version: text("version").notNull(),
    channel: text("channel").notNull(), // alpha | beta | stable
    notes: text("notes").array().notNull(),
    buildId: text("build_id").notNull(),
    buildTime: timestamp("build_time", { withTimezone: true }).notNull(),
    publishedBy: text("published_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("releases_version_uq").on(table.version), index("releases_published_idx").on(table.publishedAt)],
);
