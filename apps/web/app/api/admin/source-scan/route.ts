import { requirePermission } from "@/lib/auth/require-permission";
import { getScanStatus, scanMissingSources } from "@/lib/admin/source-scan";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_EPISODE = 5000;

/** `?animeId=123` → bölüm bölüm kaynak önbelleği durumu. */
export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const animeId = parsePositiveInt(new URL(request.url).searchParams.get("animeId"));
  if (animeId === null) return jsonError("invalid_request", 400);

  const status = await getScanStatus(animeId).catch(() => null);
  if (!status) return jsonError("not_found", 404);
  return jsonOk(status);
}

/** `{ animeId, from?, to?, limit? }` → eksik bölümler için çözümleme başlatır. */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  const animeId = parsePositiveInt(body?.animeId);
  if (animeId === null) return jsonError("invalid_request", 400);

  const from = parsePositiveInt(body?.from, MAX_EPISODE);
  const to = parsePositiveInt(body?.to, MAX_EPISODE);
  const limit = parsePositiveInt(body?.limit, 20);

  const result = await scanMissingSources({ animeId, from, to, limit }).catch(() => null);
  if (!result) return jsonError("scan_failed", 500);
  if (result.message === "not_found") return jsonError("not_found", 404);
  if (result.message === "no_episodes") return jsonError("no_episodes", 400);

  await writeAuditLog({
    actorId: check.user.id,
    action: "source.scan",
    targetType: "anime",
    targetId: String(animeId),
    metadata: { requested: result.requested, remaining: result.remaining },
  });

  return jsonOk(result);
}
