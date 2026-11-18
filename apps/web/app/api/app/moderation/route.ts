import { NextResponse } from "next/server";
import { MODERATION_ENTRY_PERMISSIONS, hasAnyPermission, type Permission } from "@serialanime/shared";
import { appContext, appHeaders } from "@/lib/app/session";
import { getAdminCounters } from "@/lib/admin/overview";
import { getPermissionsForUser, getRoleLabel } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

/**
 * Mobil yönetim girişi: kullanıcının izinleri, rolü ve panel sayaçları.
 * Yetki kararı sunucuda verilir; uygulama yalnızca gördüğü izinlere göre bölüm gösterir.
 */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const permissions = await getPermissionsForUser(user.id).catch(() => new Set<Permission>());
  const allowed = hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS);
  const [role, counters] = await Promise.all([
    getRoleLabel(user.id).catch(() => null),
    allowed ? getAdminCounters() : Promise.resolve(null),
  ]);

  return NextResponse.json(
    {
      role,
      permissions: [...permissions],
      canModerate: allowed,
      counters,
      entryPermissions: MODERATION_ENTRY_PERMISSIONS,
    },
    { headers: appHeaders() },
  );
}
