import { requirePermission } from "@/lib/auth/require-permission";
import { listAdminAnime } from "@/lib/admin/catalog";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const params = new URL(request.url).searchParams;
  const filterParam = params.get("filter");
  const filter =
    filterParam === "missing-cover" || filterParam === "adult" || filterParam === "no-synopsis" ? filterParam : "all";

  return jsonOk({
    items: await listAdminAnime({ q: params.get("q") ?? "", filter }),
  });
}
