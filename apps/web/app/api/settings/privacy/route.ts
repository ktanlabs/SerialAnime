import { db, eq, schema, sql } from "@serialanime/db";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { listPendingFollowRequests } from "@/lib/community/social";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** Gizli hesap açıkken bekleyen istekleri de döner (Ayarlar sayfası bunları listeler). */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const pending = user.isPrivate ? await listPendingFollowRequests(user.id) : [];
  return jsonOk({ isPrivate: user.isPrivate, pendingRequests: pending });
}

/**
 * Gizli hesabı açar/kapatır. KAPATMAK, bekleyen tüm istekleri OTOMATİK ONAYLAR: herkese açık bir
 * hesapta "bekleyen istek" kavramı olmaz (tersini yapmak istekleri sahipsiz bırakırdı).
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.isPrivate !== "boolean") return jsonError("invalid_body", 400);

  if (!body.isPrivate) {
    const pending = await db
      .select({ requesterId: schema.followRequest.requesterId })
      .from(schema.followRequest)
      .where(eq(schema.followRequest.targetId, user.id));
    if (pending.length > 0) {
      await db
        .insert(schema.follow)
        .values(pending.map((row) => ({ followerId: row.requesterId, followingId: user.id })))
        .onConflictDoNothing();
      await db.delete(schema.followRequest).where(eq(schema.followRequest.targetId, user.id));
    }
  }

  await db.update(schema.user).set({ isPrivate: body.isPrivate, updatedAt: sql`now()` }).where(eq(schema.user.id, user.id));
  return jsonOk({ isPrivate: body.isPrivate });
}
