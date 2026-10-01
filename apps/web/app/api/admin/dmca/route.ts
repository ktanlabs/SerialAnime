import { DMCA_STATUSES } from "@ktanime/shared";
import { jsonError, jsonOk } from "@/lib/http";
import { listDmcaRequests } from "@/lib/dmca";
import { requirePermission } from "@/lib/require-permission";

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
