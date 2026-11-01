import { jsonError, jsonOk } from "@/lib/core/http";
import { mintRealtimeToken } from "@/lib/community/realtime/token";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * İstemcinin realtime Worker'a bağlanmak için kullanacağı kısa ömürlü token.
 * `?scope=presence` (varsayılan) ya da `?scope=chat&room=<id>`. `room`, izleyicinin gerçekten o
 * odanın üyesi olduğu doğrulanmadan verilmez (Faz 5'in kalanında `conversation_members` kontrolü eklenecek;
 * şimdilik yalnızca `presence` kapsamı güvenle veriliyor).
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const scope = new URL(request.url).searchParams.get("scope") ?? "presence";
  if (scope !== "presence") {
    // TODO(Faz 5): oda üyeliği doğrulanınca "chat"/"watch" kapsamı da açılacak.
    return jsonError("scope_not_available", 501);
  }

  const token = await mintRealtimeToken({ sub: user.id, scope: "presence" });
  if (!token) return jsonError("realtime_not_configured", 503);

  return jsonOk({ token, ttlSeconds: 120 });
}
