import { validateAnnouncementInput } from "@serialanime/shared";
import { requireAnyPermission } from "@/lib/auth/require-permission";
import { createAnnouncement, deleteAnnouncement, listAnnouncements, setAnnouncementActive } from "@/lib/content/announcements";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const ALLOWED = ["settings.manage", "flags.edit"] as const;

export async function GET(request: Request) {
  const check = await requireAnyPermission(request, ALLOWED);
  if (!check.ok) return check.response;
  return jsonOk({ announcements: await listAnnouncements() });
}

/** `{ message, tone?, linkHref?, linkLabel?, endsAt? }` */
export async function POST(request: Request) {
  const check = await requireAnyPermission(request, ALLOWED);
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);
  const parsed = validateAnnouncementInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const id = await createAnnouncement(check.user.id, parsed.value);
  if (!id) return jsonError("insert_failed", 500);
  await writeAuditLog({ actorId: check.user.id, action: "announcement.create", targetType: "announcement", targetId: id, metadata: { tone: parsed.value.tone } });
  return jsonOk({ id }, 201);
}

/** `{ id, active }` — duyuruyu yayına alır ya da kaldırır. */
export async function PATCH(request: Request) {
  const check = await requireAnyPermission(request, ALLOWED);
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.id !== "string" || typeof body.active !== "boolean") return jsonError("invalid_body", 400);
  const updated = await setAnnouncementActive(body.id, body.active);
  if (!updated) return jsonError("not_found", 404);
  await writeAuditLog({ actorId: check.user.id, action: body.active ? "announcement.activate" : "announcement.deactivate", targetType: "announcement", targetId: body.id });
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request) {
  const check = await requireAnyPermission(request, ALLOWED);
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.id !== "string") return jsonError("invalid_body", 400);
  const deleted = await deleteAnnouncement(body.id);
  if (!deleted) return jsonError("not_found", 404);
  await writeAuditLog({ actorId: check.user.id, action: "announcement.delete", targetType: "announcement", targetId: body.id });
  return jsonOk({ ok: true });
}
