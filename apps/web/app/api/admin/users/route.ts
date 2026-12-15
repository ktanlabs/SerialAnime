import { requireAnyPermission } from "@/lib/auth/require-permission";
import { listAdminUsers } from "@/lib/admin/users";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/** Kullanıcı dizini: ad, kullanıcı adı veya e-posta ile arar. */
export async function GET(request: Request) {
  const check = await requireAnyPermission(request, ["users.manage", "roles.manage", "users.warn", "users.mute", "users.ban"]);
  if (!check.ok) return check.response;

  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  return jsonOk({ users: await listAdminUsers(q) });
}
