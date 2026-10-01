import { MODERATION_ENTRY_PERMISSIONS, hasAnyPermission } from "@ktanime/shared";
import { getPermissionsForUser } from "@/lib/rbac";
import { jsonOk } from "@/lib/http";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Mega menüde "Moderasyon Paneli" girişini koşullu göstermek için — yalnızca bir boole döner. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonOk({ canModerate: false });

  const permissions = await getPermissionsForUser(user.id);
  return jsonOk({ canModerate: hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS) });
}
