import { boolean, index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * RBAC (Modül 16). İzinler kod içinde sabit bir liste (`@serialanime/shared` `PERMISSIONS`); ROLLER ise
 * burada, veritabanında — admin panelinden yeni rol + izin kombinasyonu tanımlanabilmesi için.
 * Sistem rolleri (`isSystem = true`) ilk kurulumda `ensureDefaultRoles()` ile oluşturulur ve silinemez.
 */
export const role = pgTable("roles", {
  id: text("id").primaryKey(), // "kurucu", "moderator", ... ya da admin panelinde üretilen bir slug
  name: text("name").notNull(),
  permissions: text("permissions").array().notNull(),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userRole = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.roleId] }), index("user_roles_role_idx").on(table.roleId)],
);

/**
 * Denetim günlüğü. YALNIZCA EKLENIR — hiçbir API bir kaydı güncellemez ya da silmez (starter prompt:
 * "silinemez denetim günlüğü"). `metadata`, eylemin bağlamını taşır (ör. hangi içerik, hangi sebep).
 */
export const auditLogEntry = pgTable(
  "audit_log",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    action: text("action").notNull(), // "report.resolve", "role.assign", "sanction.issue" ...
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: text("metadata"), // JSON metin (jsonb yerine text: sorgulama gerekmiyor, yalnızca gösterim)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt), index("audit_log_actor_idx").on(table.actorId)],
);
