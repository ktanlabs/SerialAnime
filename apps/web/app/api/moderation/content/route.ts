import { db, eq, schema, sql } from "@serialanime/db";
import { hasAnyPermission } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { interactionBlock } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Panel dışından hızlı içerik moderasyonu: gönderi veya yorumu kaldırır.
 * Yetki sunucuda `content.remove` / `community.moderate` izinlerinden doğrulanır.
 */
export async function POST(request: Request) {
  const actor = await sessionUserFromHeaders(request.headers);
  if (!actor) return jsonError("unauthorized", 401);
  const block = interactionBlock(actor, "content");
  if (block) return jsonError(block, 403);
  const permissions = await getPermissionsForUser(actor.id);
  if (!hasAnyPermission(permissions, ["content.remove", "community.moderate"])) {
    return jsonError("forbidden", 403);
  }

  const body = await readJsonObject(request);
  const type = body?.type;
  const id = body?.id;
  if ((type !== "post" && type !== "comment") || typeof id !== "string" || !UUID_RE.test(id)) {
    return jsonError("invalid_body", 400);
  }

  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  const targetId = id;

  if (type === "post") {
    const [post] = await db
      .select({ id: schema.post.id, authorId: schema.post.authorId })
      .from(schema.post)
      .where(eq(schema.post.id, targetId))
      .limit(1);
    if (!post) return jsonError("not_found", 404);
    await db.update(schema.post).set({ deletedAt: sql`now()` }).where(eq(schema.post.id, targetId));
    await writeAuditLog({
      actorId: actor.id,
      action: "moderation.content.remove",
      targetType: "post",
      targetId,
      metadata: { reason, authorId: post.authorId },
    }).catch(() => undefined);
    return jsonOk({ removed: true });
  }

  const [comment] = await db
    .select({ id: schema.comment.id, authorId: schema.comment.userId })
    .from(schema.comment)
    .where(eq(schema.comment.id, targetId))
    .limit(1);
  if (!comment) return jsonError("not_found", 404);
  await db.update(schema.comment).set({ deletedAt: sql`now()` }).where(eq(schema.comment.id, targetId));
  await writeAuditLog({
    actorId: actor.id,
    action: "moderation.content.remove",
    targetType: "comment",
    targetId,
    metadata: { reason, authorId: comment.authorId },
  }).catch(() => undefined);
  return jsonOk({ removed: true });
}
