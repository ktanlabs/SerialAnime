import { deleteRole, updateRole } from "@/lib/auth/rbac";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const ERROR_STATUS: Record<string, number> = {
  not_found: 404,
  invalid_name: 400,
  invalid_permissions: 400,
  protected_role: 409,
};

/** `{ name?, permissions? }` — rol adını ve izinlerini günceller. Kurucu'nun izinleri kısıtlanamaz. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const result = await updateRole(id, {
    name: typeof body.name === "string" ? body.name : undefined,
    permissions: Array.isArray(body.permissions) && body.permissions.every((entry) => typeof entry === "string")
      ? (body.permissions as string[])
      : body.permissions !== undefined
        ? []
        : undefined,
  });
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);

  await writeAuditLog({
    actorId: check.user.id,
    action: "role.update",
    targetType: "role",
    targetId: id,
    metadata: { fields: Object.keys(body) },
  });
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const result = await deleteRole(id);
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);

  await writeAuditLog({ actorId: check.user.id, action: "role.delete", targetType: "role", targetId: id });
  return jsonOk({ ok: true });
}
