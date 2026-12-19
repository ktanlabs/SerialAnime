import { NextResponse } from "next/server";
import { MAINTENANCE_SCOPES, hasPermission } from "@serialanime/shared";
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
  const [user, maintenance, scopeFlags] = await Promise.all([
    sessionUserFromHeaders(request.headers).catch(() => null),
    isFeatureEnabled("maintenance_mode").catch(() => false),
    Promise.all(
      MAINTENANCE_SCOPES.map(async (scope) => [scope.flag, await isFeatureEnabled(scope.flag).catch(() => false)] as const),
    ),
  ]);

  const anyScopeEnabled = !maintenance && scopeFlags.some(([, enabled]) => enabled);

  const [canManage, announcement, maintenanceMessage] = await Promise.all([
    maintenance && user
      ? getPermissionsForUser(user.id).then((perms) => hasPermission(perms, "flags.edit")).catch(() => false)
      : Promise.resolve(false),
    maintenance || anyScopeEnabled ? getActiveAnnouncement().catch(() => null) : Promise.resolve(null),
    maintenance || anyScopeEnabled ? getPublicSetting("maintenance.message").catch(() => null) : Promise.resolve(null),
  ]);

  // Kapsam bayrakları yalnızca site geneli bakım kapalıyken anlamlı.
  const scopes = Object.fromEntries(scopeFlags.map(([flag, enabled]) => [flag, enabled && !maintenance])) as Record<string, boolean>;

  return NextResponse.json(
    {
      maintenance: maintenance && !canManage,
      maintenanceEnabled: maintenance,
      canManage,
      scopes,
      announcement,
      maintenanceMessage,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": user ? "private, max-age=15" : "public, s-maxage=30, stale-while-revalidate=60",
      },
    },
  );
}
