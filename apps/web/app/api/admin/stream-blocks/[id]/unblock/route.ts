import { unblockStream } from "@/lib/moderation/stream-blocks";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

/** Engel kaldırma: oynatma bir sonraki istekte yeniden çözülür, işlem denetim günlüğüne yazılır. */
export async function POST(request: Request, context: Context) {
  const check = await requirePermission(request, "dmca.review");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await context.params).id);
  if (id === null) return jsonError("invalid_id", 400);

  const result = await unblockStream(id, check.user.id);
  if (!result.ok) return jsonError(result.error, 404);
  return jsonOk({ ok: true, removed: result.removed });
}
