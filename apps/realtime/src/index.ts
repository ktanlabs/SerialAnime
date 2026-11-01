import { ChatRoom } from "./ChatRoom";
import { corsHeaders } from "./cors";
import type { Env } from "./env";
import { UserHub } from "./UserHub";
import { verifyToken } from "./token";

export { ChatRoom, UserHub };

/**
 * Giriş noktası. Yol: `/connect/presence` (UserHub) ya da `/connect/chat/:roomId` (ChatRoom).
 * Sorgu dizesinde `?token=` beklenir; token Next.js tarafından imzalanır (`apps/web/lib/realtime/token.ts`).
 * Presence durumu (`/presence/:userId/status`) ve oda üye sayısı (`/rooms/:roomId/members`) token'sız,
 * yalnızca CORS ile SerialAnime kökenine açık salt-okunur uç noktalardır.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = env.ALLOWED_ORIGIN;

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin, allowedOrigin) });
    }

    const presenceStatus = /^\/presence\/([^/]+)\/status$/.exec(url.pathname);
    if (presenceStatus && request.method === "GET") {
      const userId = presenceStatus[1] as string;
      const stub = env.USER_HUB.get(env.USER_HUB.idFromName(userId));
      const response = await stub.fetch("https://internal/status");
      return new Response(response.body, { headers: { ...corsHeaders(origin, allowedOrigin), "Content-Type": "application/json" } });
    }

    const roomMembers = /^\/rooms\/([^/]+)\/members$/.exec(url.pathname);
    if (roomMembers && request.method === "GET") {
      const roomId = roomMembers[1] as string;
      const stub = env.CHAT_ROOM.get(env.CHAT_ROOM.idFromName(roomId));
      const response = await stub.fetch(`https://internal/members${url.search}`);
      return new Response(response.body, { headers: { ...corsHeaders(origin, allowedOrigin), "Content-Type": "application/json" } });
    }

    const broadcast = /^\/rooms\/([^/]+)\/broadcast$/.exec(url.pathname);
    if (broadcast && request.method === "POST") {
      const roomId = broadcast[1] as string;
      const stub = env.CHAT_ROOM.get(env.CHAT_ROOM.idFromName(roomId));
      return stub.fetch("https://internal/broadcast", { method: "POST", headers: request.headers, body: request.body });
    }

    if (url.pathname === "/connect/presence") {
      const token = url.searchParams.get("token") ?? "";
      const payload = await verifyToken(token, env.REALTIME_TOKEN_SECRET);
      if (!payload || payload.scope !== "presence") return new Response("unauthorized", { status: 401 });

      const stub = env.USER_HUB.get(env.USER_HUB.idFromName(payload.sub));
      return stub.fetch(request);
    }

    const chatConnect = /^\/connect\/chat\/([^/]+)$/.exec(url.pathname);
    if (chatConnect) {
      const roomId = chatConnect[1] as string;
      const token = url.searchParams.get("token") ?? "";
      const payload = await verifyToken(token, env.REALTIME_TOKEN_SECRET);
      if (!payload || payload.scope !== "chat" || payload.room !== roomId) {
        return new Response("unauthorized", { status: 401 });
      }

      const stub = env.CHAT_ROOM.get(env.CHAT_ROOM.idFromName(roomId));
      const forwardUrl = new URL("https://internal/");
      forwardUrl.searchParams.set("userId", payload.sub);
      return stub.fetch(new Request(forwardUrl, request));
    }

    return new Response("Bulunamadı", { status: 404 });
  },
};
