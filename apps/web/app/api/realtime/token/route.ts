import { and, db, eq, schema } from "@serialanime/db";
import { jsonError, jsonOk } from "@/lib/core/http";
import { mintRealtimeToken } from "@/lib/community/realtime/token";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * İstemcinin realtime Worker'a bağlanmak için kullanacağı kısa ömürlü token.
 * `?scope=presence` (varsayılan) ya da `?scope=chat&room=<konuşma-id>`.
 * Chat kapsamı yalnızca konuşmanın üyesine verilir; üye olmayan 403 alır.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const params = new URL(request.url).searchParams;
  const scope = params.get("scope") ?? "presence";

  if (scope === "presence") {
    const token = await mintRealtimeToken({ sub: user.id, scope: "presence" });
    if (!token) return jsonError("realtime_not_configured", 503);
    return jsonOk({ token, ttlSeconds: 120 });
  }

  if (scope === "chat") {
    const room = params.get("room") ?? "";
    if (!UUID_RE.test(room)) return jsonError("invalid_room", 400);

    const member = await db
      .select({ userId: schema.conversationMember.userId })
      .from(schema.conversationMember)
      .where(
        and(
          eq(schema.conversationMember.conversationId, room),
          eq(schema.conversationMember.userId, user.id),
        ),
      )
      .limit(1);
    if (member.length === 0) return jsonError("forbidden", 403);

    const token = await mintRealtimeToken({ sub: user.id, scope: "chat", room });
    if (!token) return jsonError("realtime_not_configured", 503);
    return jsonOk({ token, ttlSeconds: 120 });
  }

  return jsonError("scope_not_available", 501);
}
