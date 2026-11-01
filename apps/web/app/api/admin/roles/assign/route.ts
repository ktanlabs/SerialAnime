import { assignRole, revokeRole } from "@/lib/auth/rbac";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";
import { writeAuditLog } from "@/lib/moderation/audit";
import { findProfileByUsername } from "@/lib/community/social";

export const dynamic = "force-dynamic";

async function resolveTargetUserId(body: Record<string, unknown>): Promise<string | null> {
  if (typeof body.userId === "string") return body.userId;
  if (typeof body.username === "string") return (await findProfileByUsername(body.username))?.id ?? null;
  return null;
}

/** `{ username | userId, roleId }` — hedef kullanıcıya bir rol atar. */
export async function POST(request: Request) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.roleId !== "string") return jsonError("invalid_body", 400);

  const targetUserId = await resolveTargetUserId(body);
  if (!targetUserId) return jsonError("user_not_found", 404);

  const assigned = await assignRole(targetUserId, body.roleId);
  if (!assigned) return jsonError("role_not_found", 404);

  await writeAuditLog({ actorId: check.user.id, action: "role.assign", targetType: "user", targetId: targetUserId, metadata: { roleId: body.roleId } });
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request) {
  const check = await requirePermission(request, "roles.manage");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.roleId !== "string") return jsonError("invalid_body", 400);

  const targetUserId = await resolveTargetUserId(body);
  if (!targetUserId) return jsonError("user_not_found", 404);

  await revokeRole(targetUserId, body.roleId);
  await writeAuditLog({ actorId: check.user.id, action: "role.revoke", targetType: "user", targetId: targetUserId, metadata: { roleId: body.roleId } });
  return jsonOk({ ok: true });
}
