import { requirePermission } from "@/lib/auth/require-permission";
import { setAnnouncementActive } from "@/lib/content/announcements";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ active: boolean }` — duyuruyu yayından kaldırır / yeniden açar. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !body || typeof body.active !== "boolean") return jsonError("invalid_body", 400);

  if (!(await setAnnouncementActive(id, body.active))) return jsonError("not_found", 404);
  await writeAuditLog({ actorId: check.user.id, action: body.active ? "announcement.enable" : "announcement.disable", targetType: "announcement", targetId: id });
  return jsonOk({ ok: true });
}
