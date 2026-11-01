import { db, eq, schema, sql } from "@serialanime/db";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * `{ enabled: boolean, reason?: string }` — kaynağı kapatır/açar. Kayıt silinmez (arşivde kalır);
 * kapatma nedeni (ör. hak sahibi bildirimi) saklanır.
 */
export async function PATCH(request: Request, { params }: Context) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await params).id);
  const body = await readJsonObject(request);
  if (id === null || !body || typeof body.enabled !== "boolean") return jsonError("invalid_body", 400);

  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";
  if (!body.enabled && reason === "") return jsonError("reason_required", 400);

  const [updated] = await db
    .update(schema.videoSource)
    .set({ enabled: body.enabled, disabledReason: body.enabled ? null : reason, updatedAt: sql`now()` })
    .where(eq(schema.videoSource.id, id))
    .returning({ id: schema.videoSource.id });
  if (!updated) return jsonError("not_found", 404);

  await writeAuditLog({
    actorId: check.user.id,
    action: body.enabled ? "video_source.enable" : "video_source.disable",
    targetType: "video_source",
    targetId: String(id),
    metadata: body.enabled ? undefined : { reason },
  });
  return jsonOk({ ok: true });
}
