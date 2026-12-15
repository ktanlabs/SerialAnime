import { requireAnyPermission } from "@/lib/auth/require-permission";
import { listAdminCommunityContent, moderateCommunityContent } from "@/lib/admin/community";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const ALLOWED = ["community.moderate", "content.remove", "reports.review"] as const;

export async function GET(request: Request) {
  const check = await requireAnyPermission(request, ALLOWED);
  if (!check.ok) return check.response;

  const params = new URL(request.url).searchParams;
  const typeParam = params.get("type");
  const statusParam = params.get("status");
  const type = typeParam === "post" || typeParam === "comment" ? typeParam : "all";
  const status = statusParam === "visible" || statusParam === "removed" ? statusParam : "all";

  return jsonOk({
    items: await listAdminCommunityContent({
      type,
      status,
      q: params.get("q") ?? "",
    }),
  });
}

/** `{ type: "post" | "comment", id, action: "remove" | "restore" }` */
export async function PATCH(request: Request) {
  const check = await requireAnyPermission(request, ["community.moderate", "content.remove"]);
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.type !== "string" || typeof body.id !== "string" || (body.action !== "remove" && body.action !== "restore")) {
    return jsonError("invalid_body", 400);
  }

  const result = await moderateCommunityContent({
    actorId: check.user.id,
    type: body.type,
    id: body.id,
    action: body.action,
  });
  if (!result.ok) return jsonError(result.error, result.error === "not_found" ? 404 : 400);
  return jsonOk({ ok: true });
}
