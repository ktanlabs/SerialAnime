import { validateBlogInput } from "@serialanime/shared";
import { requirePermission } from "@/lib/auth/require-permission";
import { deleteBlogPost, updateBlogPost } from "@/lib/content/blog";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ title, excerpt?, body, status?: "draft" | "published" }` — içeriği günceller; adres (slug) değişmez. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "blog.publish");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !body) return jsonError("invalid_body", 400);
  const parsed = validateBlogInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  if (body.status !== undefined && body.status !== "draft" && body.status !== "published") return jsonError("invalid_status", 400);

  const status = body.status === "draft" || body.status === "published" ? body.status : undefined;
  if (!(await updateBlogPost(id, parsed.value, status))) return jsonError("not_found", 404);
  await writeAuditLog({ actorId: check.user.id, action: status === "published" ? "blog.publish" : "blog.update", targetType: "blog_post", targetId: id });
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requirePermission(request, "blog.publish");
  if (!check.ok) return check.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);
  if (!(await deleteBlogPost(id))) return jsonError("not_found", 404);
  await writeAuditLog({ actorId: check.user.id, action: "blog.delete", targetType: "blog_post", targetId: id });
  return jsonOk({ ok: true });
}
