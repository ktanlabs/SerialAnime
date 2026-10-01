import { MODERATION_ENTRY_PERMISSIONS, hasAnyPermission } from "@ktanime/shared";
import { listAuditLog } from "@/lib/audit";
import { jsonError, jsonOk } from "@/lib/http";
import { getPermissionsForUser } from "@/lib/rbac";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Denetim günlüğünü herhangi bir yönetim yetkisine sahip ekip üyesi okuyabilir (şeffaflık); YAZILAMAZ. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const permissions = await getPermissionsForUser(user.id);
  if (!hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS)) return jsonError("forbidden", 403);

  return jsonOk({ entries: await listAuditLog() });
}
