import { requirePermission } from "@/lib/auth/require-permission";
import { getAdminSettings, updateAdminSettings } from "@/lib/admin/settings";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "settings.manage");
  if (!check.ok) return check.response;
  return jsonOk({ settings: await getAdminSettings() });
}

export async function PATCH(request: Request) {
  const check = await requirePermission(request, "settings.manage");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);
  const result = await updateAdminSettings(check.user.id, body);
  if (!result.ok) return jsonError(result.error, 400);
  return jsonOk({ settings: result.settings });
}
