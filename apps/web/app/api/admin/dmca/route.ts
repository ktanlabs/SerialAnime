import { DMCA_STATUSES } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { listDmcaRequests } from "@/lib/moderation/dmca";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

function isDmcaStatus(value: string): value is (typeof DMCA_STATUSES)[number] {
  return (DMCA_STATUSES as readonly string[]).includes(value);
}

export async function GET(request: Request) {
  const check = await requirePermission(request, "dmca.review");
  if (!check.ok) return check.response;

  const statusParam = new URL(request.url).searchParams.get("status") ?? "pending";
  if (!isDmcaStatus(statusParam)) return jsonError("invalid_status", 400);

  return jsonOk({ requests: await listDmcaRequests(statusParam) });
}
