import { requirePermission } from "@/lib/auth/require-permission";
import { applyUserAccountAction, listSanctionsForAdminUser, type UserAccountAction } from "@/lib/admin/users";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const ACTIONS: readonly UserAccountAction[] = ["verify_email", "freeze", "unfreeze", "revoke_sanction"];
const ERROR_STATUS: Record<string, number> = { not_found: 404, invalid_body: 400 };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "users.manage");
  if (!check.ok) return check.response;
  const { id } = await context.params;
  return jsonOk({ sanctions: await listSanctionsForAdminUser(id) });
}

/** `{ action: "verify_email" | "freeze" | "unfreeze" | "revoke_sanction", sanctionId? }` */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "users.manage");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!body || typeof body.action !== "string" || !(ACTIONS as readonly string[]).includes(body.action)) {
    return jsonError("invalid_body", 400);
  }

  const result = await applyUserAccountAction({
    actorId: check.user.id,
    userId: id,
    action: body.action as UserAccountAction,
    sanctionId: typeof body.sanctionId === "number" ? body.sanctionId : undefined,
  });
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ ok: true });
}
