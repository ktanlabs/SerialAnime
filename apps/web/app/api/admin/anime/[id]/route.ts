import { requirePermission } from "@/lib/auth/require-permission";
import { deleteAnimeRecord, updateAnimeRecord } from "@/lib/admin/catalog";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await context.params).id);
  const body = await readJsonObject(request);
  if (id === null || !body) return jsonError("invalid_body", 400);

  const result = await updateAnimeRecord(check.user.id, id, body);
  if (!result.ok) return jsonError(result.error, result.error === "not_found" ? 404 : 400);
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await context.params).id);
  if (id === null) return jsonError("invalid_body", 400);
  const result = await deleteAnimeRecord(check.user.id, id);
  if (!result.ok) return jsonError(result.error, 404);
  return jsonOk({ ok: true });
}
