import { jsonOk, parsePositiveInt } from "@/lib/core/http";
import { listStreamBlocks } from "@/lib/moderation/stream-blocks";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

/** Etkin oynatma engelleri — yönetici listesi. Telif bildirimlerini inceleyen izin yeterli. */
export async function GET(request: Request) {
  const check = await requirePermission(request, "dmca.review");
  if (!check.ok) return check.response;

  const limitParam = new URL(request.url).searchParams.get("limit");
  const limit = (limitParam ? parsePositiveInt(limitParam, 200) : null) ?? 100;
  return jsonOk({ blocks: await listStreamBlocks(limit) });
}
