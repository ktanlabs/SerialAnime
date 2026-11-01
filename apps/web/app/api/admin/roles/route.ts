import { createRole, listRoles } from "@/lib/auth/rbac";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  return jsonOk({ roles: await listRoles() });
}

export async function POST(request: Request) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.name !== "string" || !Array.isArray(body.permissions)) return jsonError("invalid_body", 400);

  const result = await createRole(body.name, body.permissions as string[]);
  if (!result.ok) return jsonError(result.error, result.error === "id_taken" ? 409 : 400);

  await writeAuditLog({ actorId: check.user.id, action: "role.create", targetType: "role", targetId: result.id });
  return jsonOk({ id: result.id }, 201);
}
