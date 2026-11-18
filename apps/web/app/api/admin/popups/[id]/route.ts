import { requirePermission } from "@/lib/auth/require-permission";
import { deletePopup, setPopupActive, updatePopup, validatePopupInput } from "@/lib/content/popups";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * İki biçim desteklenir:
 *  - `{ active: boolean }` → yayınla / kaldır.
 *  - tam gövde (`title` zorunlu) + `active?` → popup'ı düzenle.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;

  const { id } = await params;
  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  if (typeof body.title !== "string") {
    if (typeof body.active !== "boolean") return jsonError("invalid_body", 400);
    const updated = await setPopupActive(id, body.active);
    if (!updated) return jsonError("not_found", 404);
    await writeAuditLog({
      actorId: check.user.id,
      action: "popup.toggle",
      targetType: "popup",
      targetId: id,
      metadata: { active: body.active },
    });
    return jsonOk({ ok: true });
  }

  const parsed = validatePopupInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const active = typeof body.active === "boolean" ? body.active : true;
  const updated = await updatePopup(id, parsed.value, active);
  if (!updated) return jsonError("not_found", 404);
  await writeAuditLog({
    actorId: check.user.id,
    action: "popup.update",
    targetType: "popup",
    targetId: id,
    metadata: { active },
  });
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;

  const { id } = await params;
  const removed = await deletePopup(id);
  if (!removed) return jsonError("not_found", 404);
  await writeAuditLog({
    actorId: check.user.id,
    action: "popup.delete",
    targetType: "popup",
    targetId: id,
    metadata: {},
  });
  return jsonOk({ ok: true });
}
