import "server-only";

import { type Permission, hasAnyPermission, hasPermission } from "@serialanime/shared";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { jsonError } from "@/lib/core/http";
import { sessionUserFromHeaders, type SessionUser } from "@/lib/auth/viewer";

export type PermissionCheck = { ok: true; user: SessionUser } | { ok: false; response: Response };

/**
 * Yönetim uç noktalarının ortak kapısı: oturum + izin kontrolü tek yerde. Yetkisiz erişim
 * `unauthorized` (401, oturum yok) ya da `forbidden` (403, izin yok) ile ayırt edilir.
 */
export async function requirePermission(request: Request, permission: Permission): Promise<PermissionCheck> {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return { ok: false, response: jsonError("unauthorized", 401) };

  const permissions = await getPermissionsForUser(user.id);
  if (!hasPermission(permissions, permission)) return { ok: false, response: jsonError("forbidden", 403) };

  return { ok: true, user };
}

/** Birden çok izinden en az biri yeterliyse geçer (ör. kullanıcı listesini görmek). */
export async function requireAnyPermission(request: Request, permissions: readonly Permission[]): Promise<PermissionCheck> {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return { ok: false, response: jsonError("unauthorized", 401) };

  const granted = await getPermissionsForUser(user.id);
  if (!hasAnyPermission(granted, permissions)) return { ok: false, response: jsonError("forbidden", 403) };

  return { ok: true, user };
}
