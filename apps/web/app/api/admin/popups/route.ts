import { requirePermission } from "@/lib/auth/require-permission";
import { createPopup, listPopups, validatePopupInput } from "@/lib/content/popups";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;
  return jsonOk({ popups: await listPopups() });
}

/** `{ title, description?, imageUrl?, buttonLabel?, buttonHref?, accent?, endsAt? }` */
export async function POST(request: Request) {
  const check = await requirePermission(request, "flags.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);
  const parsed = validatePopupInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const id = await createPopup(check.user.id, parsed.value);
  if (!id) return jsonError("insert_failed", 500);
  await writeAuditLog({
    actorId: check.user.id,
    action: "popup.create",
    targetType: "popup",
    targetId: id,
    metadata: { accent: parsed.value.accent },
  });
  return jsonOk({ id }, 201);
}
