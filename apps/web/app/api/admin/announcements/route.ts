import { validateAnnouncementInput } from "@serialanime/shared";
import { requirePermission } from "@/lib/auth/require-permission";
import { createAnnouncement, listAnnouncements } from "@/lib/content/announcements";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;
  return jsonOk({ announcements: await listAnnouncements() });
}

/** `{ message, tone?, linkHref?, linkLabel?, endsAt? }` */
export async function POST(request: Request) {
  const check = await requirePermission(request, "flags.edit");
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
