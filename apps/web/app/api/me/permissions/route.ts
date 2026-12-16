import { MODERATION_ENTRY_PERMISSIONS, hasAnyPermission } from "@serialanime/shared";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** Oturum sahibinin izin listesi: istemci moderasyon düğmelerini yalnızca yetkiye göre gösterir. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonOk({ canModerate: false, permissions: [] as string[] });

  const permissions = await getPermissionsForUser(user.id);
  return jsonOk({
    canModerate: hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS),
    permissions: Array.from(permissions),
  });
}
