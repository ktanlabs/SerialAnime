import { resolveDmcaRequest } from "@/lib/moderation/dmca";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES = new Set(["accepted", "rejected", "counter_noticed"]);

export async function POST(request: Request, context: Context) {
  const check = await requirePermission(request, "dmca.review");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await context.params).id);
  if (id === null) return jsonError("invalid_id", 400);

  const body = await readJsonObject(request);
  const status = body?.status;
  if (typeof status !== "string" || !VALID_STATUSES.has(status)) return jsonError("invalid_body", 400);

  const removeAnime = body?.removeAnime === true;
  const result = await resolveDmcaRequest(id, check.user.id, status as "accepted" | "rejected" | "counter_noticed", {
    removeAnime: status === "accepted" && removeAnime,
  });
  if (!result.ok) return jsonError(result.error, 404);
  return jsonOk({
    ok: true,
    disabledSources: result.disabledSources,
    blockedStreams: result.blockedStreams,
    removedAnime: result.removedAnime,
    restoredSources: result.restoredSources,
    unblockedStreams: result.unblockedStreams,
  });
}
