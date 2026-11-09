import { isFeatureFlagKey } from "@serialanime/shared";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";
import { listFeatureFlags, setFeatureFlag } from "@/lib/system/flags";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;
  return jsonOk({ flags: await listFeatureFlags() });
}

/** `{ key, enabled }` — özellik bayrağını açar/kapatır. */
export async function PATCH(request: Request) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || !isFeatureFlagKey(body.key) || typeof body.enabled !== "boolean") return jsonError("invalid_body", 400);

  await setFeatureFlag(body.key, body.enabled, check.user.id);
  await writeAuditLog({ actorId: check.user.id, action: "flag.set", targetType: "feature_flag", targetId: body.key, metadata: { enabled: body.enabled } });
  return jsonOk({ ok: true });
}
