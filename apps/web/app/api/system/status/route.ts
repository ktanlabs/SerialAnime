import { MAINTENANCE_SCOPES, hasPermission } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { isFeatureEnabled } from "@/lib/system/flags";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { getActiveAnnouncement } from "@/lib/content/announcements";
import { getPublicSetting } from "@/lib/admin/settings";

export const dynamic = "force-dynamic";

/**
 * Kabuğun açılışta sorduğu sistem durumu: bakım modu açık mı, ziyaretçi yönetim iznine sahip mi,
 * gösterilecek duyuru var mı. Bayrak hatası siteyi kapatmaz (varsayılan: bakım kapalı).
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers).catch(() => null);

  const [maintenance, canManage, announcement, maintenanceMessage, scopeFlags] = await Promise.all([
    isFeatureEnabled("maintenance_mode").catch(() => false),
    user ? getPermissionsForUser(user.id).then((perms) => hasPermission(perms, "flags.edit")).catch(() => false) : Promise.resolve(false),
    getActiveAnnouncement().catch(() => null),
    getPublicSetting("maintenance.message").catch(() => null),
    Promise.all(
      MAINTENANCE_SCOPES.map(async (scope) => [scope.flag, await isFeatureEnabled(scope.flag).catch(() => false)] as const),
    ),
  ]);

  // Kapsam bayrakları yalnızca site geneli bakım kapalıyken anlamlı.
  const scopes = Object.fromEntries(scopeFlags.map(([flag, enabled]) => [flag, enabled && !maintenance])) as Record<string, boolean>;

  return jsonOk({
    maintenance: maintenance && !canManage,
    maintenanceEnabled: maintenance,
    canManage,
    scopes,
    announcement,
    maintenanceMessage,
  });
}
