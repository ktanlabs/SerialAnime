import "server-only";

import { and, db, eq, schema } from "@serialanime/db";
import { PERMISSIONS, SYSTEM_ROLES, isPermission, type Permission } from "@serialanime/shared";

/** İlk çağrıda sistem rollerini oluşturur; sonraki çağrılar `onConflictDoNothing` sayesinde ucuzdur. */
export async function ensureDefaultRoles(): Promise<void> {
  await db
    .insert(schema.role)
    .values(SYSTEM_ROLES.map((r) => ({ id: r.id, name: r.name, permissions: [...r.permissions], isSystem: true })))
    .onConflictDoNothing();
}

/**
 * İlk yönetici (Kurucu) sorunu: roller `roles.manage` iznini gerektirir, ama başlangıçta kimsede bu izin
 * yok. Çözüm: `FOUNDER_EMAIL` ortam değişkeniyle eşleşen VE e-postası doğrulanmış kullanıcı, ilk izin
 * kontrolünde otomatik olarak "kurucu" rolüne atanır. Güvenlik: e-posta doğrulaması zorunlu olduğundan
 * (bkz. lib/auth/auth.ts `requireEmailVerification`) yalnızca o gelen kutusuna erişimi olan kişi bu rolü
 * alabilir; ortam değişkeni yalnızca sunucuda yaşar. Değişken tanımsızsa hiçbir şey yapmaz.
 */
async function ensureFounderRole(userId: string): Promise<void> {
  const founderEmail = process.env.FOUNDER_EMAIL?.trim().toLowerCase();
  if (!founderEmail) return;

  const [row] = await db
    .select({ email: schema.user.email, emailVerified: schema.user.emailVerified })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (!row || !row.emailVerified || row.email.toLowerCase() !== founderEmail) return;

  await ensureDefaultRoles();
  await db.insert(schema.userRole).values({ userId, roleId: "kurucu" }).onConflictDoNothing();
}

export async function getPermissionsForUser(userId: string): Promise<Set<Permission>> {
  await ensureFounderRole(userId);

  const rows = await db
    .select({ id: schema.role.id, permissions: schema.role.permissions })
    .from(schema.userRole)
    .innerJoin(schema.role, eq(schema.userRole.roleId, schema.role.id))
    .where(eq(schema.userRole.userId, userId));

  const permissions = new Set<Permission>();
  for (const row of rows) {
    // Kurucu her zaman tüm izinlere sahiptir; yeni izinler eklendiğinde geçmişe dönük de geçerli olur.
    if (row.id === "kurucu") {
      for (const permission of PERMISSIONS) permissions.add(permission);
      continue;
    }
    for (const permission of row.permissions) {
      if (isPermission(permission)) permissions.add(permission);
    }
  }
  return permissions;
}

/** Profilde isim yanında gösterilecek yetkili etiketi. En yüksek rol kazanır. */
export async function getRoleLabel(userId: string): Promise<"Kurucu" | "Moderatör" | null> {
  const rows = await db
    .select({ id: schema.role.id })
    .from(schema.userRole)
    .innerJoin(schema.role, eq(schema.userRole.roleId, schema.role.id))
    .where(eq(schema.userRole.userId, userId));
  const ids = new Set(rows.map((row) => row.id));
  if (ids.has("kurucu")) return "Kurucu";
  if (ids.has("moderator")) return "Moderatör";
  return null;
}

export interface RoleSummary {
  id: string;
  name: string;
  permissions: Permission[];
  isSystem: boolean;
  memberCount: number;
}

export async function listRoles(): Promise<RoleSummary[]> {
  await ensureDefaultRoles();
  const rows = await db
    .select({
      id: schema.role.id,
      name: schema.role.name,
      permissions: schema.role.permissions,
      isSystem: schema.role.isSystem,
      memberCount: db.$count(schema.userRole, eq(schema.userRole.roleId, schema.role.id)),
    })
    .from(schema.role);
  return rows.map((row) => ({ ...row, permissions: row.permissions.filter(isPermission) }));
}

export type CreateRoleResult = { ok: true; id: string } | { ok: false; error: "invalid_name" | "invalid_permissions" | "id_taken" };

function slugifyRoleId(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export async function createRole(name: string, permissions: string[]): Promise<CreateRoleResult> {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > 60) return { ok: false, error: "invalid_name" };
  if (permissions.length === 0 || !permissions.every(isPermission)) return { ok: false, error: "invalid_permissions" };

  const id = slugifyRoleId(trimmed) || "rol";
  const inserted = await db
    .insert(schema.role)
    .values({ id, name: trimmed, permissions, isSystem: false })
    .onConflictDoNothing()
    .returning({ id: schema.role.id });
  if (inserted.length === 0) return { ok: false, error: "id_taken" };
  return { ok: true, id };
}

export async function assignRole(userId: string, roleId: string): Promise<boolean> {
  await ensureDefaultRoles(); // sistem rolleri henüz hiç oluşturulmamış olabilir (ör. Kurucu ilk kez rol atıyor)
  const [roleRow] = await db.select({ id: schema.role.id }).from(schema.role).where(eq(schema.role.id, roleId)).limit(1);
  if (!roleRow) return false;
  await db.insert(schema.userRole).values({ userId, roleId }).onConflictDoNothing();
  return true;
}

export async function revokeRole(userId: string, roleId: string): Promise<void> {
  await db.delete(schema.userRole).where(and(eq(schema.userRole.userId, userId), eq(schema.userRole.roleId, roleId)));
}

export type UpdateRoleResult =
  | { ok: true }
  | { ok: false; error: "invalid_name" | "invalid_permissions" | "not_found" | "protected_role" };

export async function updateRole(roleId: string, input: { name?: string; permissions?: string[] }): Promise<UpdateRoleResult> {
  await ensureDefaultRoles();
  const [existing] = await db.select().from(schema.role).where(eq(schema.role.id, roleId)).limit(1);
  if (!existing) return { ok: false, error: "not_found" };

  const patch: { name?: string; permissions?: string[] } = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (trimmed.length === 0 || trimmed.length > 60) return { ok: false, error: "invalid_name" };
    patch.name = trimmed;
  }
  if (input.permissions !== undefined) {
    if (input.permissions.length === 0 || !input.permissions.every(isPermission)) {
      return { ok: false, error: "invalid_permissions" };
    }
    if (roleId === "kurucu") return { ok: false, error: "protected_role" };
    patch.permissions = [...new Set(input.permissions)];
  }
  if (Object.keys(patch).length === 0) return { ok: true };

  await db.update(schema.role).set(patch).where(eq(schema.role.id, roleId));
  return { ok: true };
}

export type DeleteRoleResult = { ok: true } | { ok: false; error: "not_found" | "protected_role" };

export async function deleteRole(roleId: string): Promise<DeleteRoleResult> {
  const [existing] = await db.select({ id: schema.role.id, isSystem: schema.role.isSystem }).from(schema.role).where(eq(schema.role.id, roleId)).limit(1);
  if (!existing) return { ok: false, error: "not_found" };
  if (existing.isSystem) return { ok: false, error: "protected_role" };
  await db.delete(schema.role).where(eq(schema.role.id, roleId));
  return { ok: true };
}

export { PERMISSIONS };
