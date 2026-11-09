import { validateBlogInput } from "@serialanime/shared";
import { requirePermission } from "@/lib/auth/require-permission";
import { createBlogPost, listAllPostsForAdmin } from "@/lib/content/blog";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "blog.publish");
  if (!check.ok) return check.response;
  return jsonOk({ posts: await listAllPostsForAdmin() });
}

/** `{ title, excerpt?, body }` — taslak oluşturur (yayınlamak için PATCH ile `status: "published"`). */
export async function POST(request: Request) {
  const check = await requirePermission(request, "blog.publish");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);
  const parsed = validateBlogInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const created = await createBlogPost(check.user.id, parsed.value);
  if (!created) return jsonError("insert_failed", 500);
  await writeAuditLog({ actorId: check.user.id, action: "blog.create", targetType: "blog_post", targetId: created.id });
  return jsonOk({ id: created.id, slug: created.slug }, 201);
}
