/**
 * İzin tabanlı RBAC (Modül 16). İzinler sabit bir liste; ROLLER ise admin panelinden
 * oluşturulabilen, izin listelerinin adlandırılmış birleşimleridir (bkz. `packages/db/schema/rbac.ts`
 * — roller DB'de, izinler burada kod içinde sabit).
 */
export const PERMISSIONS = [
  "reports.review",
  "content.remove",
  "users.warn",
  "users.mute",
  "users.ban",
  "roles.manage",
  "blog.publish",
  "catalog.edit",
  "releases.publish",
  "flags.edit",
  "xp.configure",
  "dmca.review",
  "bugs.review",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

export interface SystemRoleDefinition {
  id: string;
  name: string;
  permissions: readonly Permission[];
}

/**
 * Varsayılan (sistem) roller — silinemez, ilk kurulumda otomatik oluşturulur. Admin panelinden bunlara
 * ek olarak SERBEST izin kombinasyonlu yeni roller tanımlanabilir (bkz. `ensureDefaultRoles`).
 */
export const SYSTEM_ROLES: readonly SystemRoleDefinition[] = [
  {
    id: "kurucu",
    name: "Kurucu",
    permissions: PERMISSIONS, // tüm izinler
  },
  {
    id: "moderator",
    name: "Moderatör",
    permissions: ["reports.review", "content.remove", "users.warn", "users.mute", "users.ban", "dmca.review", "bugs.review"],
  },
  {
    id: "editor",
    name: "Editör",
    permissions: ["catalog.edit"],
  },
  {
    id: "blog_yazari",
    name: "Blog Yazarı",
    permissions: ["blog.publish"],
  },
];

export function hasPermission(userPermissions: ReadonlySet<Permission>, permission: Permission): boolean {
  return userPermissions.has(permission);
}

export function hasAnyPermission(userPermissions: ReadonlySet<Permission>, permissions: readonly Permission[]): boolean {
  return permissions.some((permission) => userPermissions.has(permission));
}

/** Moderasyon Paneli girişi bu izinlerden en az birini gerektirir (mega menüde koşullu gösterim için). */
export const MODERATION_ENTRY_PERMISSIONS: readonly Permission[] = [
  "reports.review",
  "content.remove",
  "users.warn",
  "users.mute",
  "users.ban",
  "roles.manage",
  "dmca.review",
  // Ekonomi yöneticisi de panele girebilmeli; bölümün kendi sayfası izni ayrıca zorlar.
  "xp.configure",
];
