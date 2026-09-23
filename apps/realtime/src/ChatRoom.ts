import type { Env } from "./env";

interface Attachment {
  userId: string;
}

/**
 * Bir sohbet/oda (DM ya da birlikte izleme) başına BİR Durable Object. SAF BİR YAYINCI-ABONE
 * RÖLESİDİR: mesaj İÇERİĞİNİ kalıcı olarak SAKLAMAZ (kalıcılık Postgres'te, Next.js API'sinde —
 * bkz. apps/web/lib/messages.ts). Burada yalnızca o an bağlı olan üyelere anlık iletim yapılır;
 * bağlı değilseniz mesajı `GET /api/mesajlar/...` ile normal şekilde çekersiniz.
 *
 * Yayın iki yoldan gelir:
 *  1) Bağlı bir istemciden WebSocket mesajı (oda içi anlık olaylar: yazıyor göstergesi, DM ciphertext relay).
 *  2) Next.js sunucusundan imzalı bir `POST /broadcast` isteği (mesaj Postgres'e yazıldıktan SONRA,
 *     o anda bağlı olmayan cihazlara da tutarlı bir sıra numarası ile iletim garantisi için).
 */
export class ChatRoom implements DurableObject {
  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/broadcast" && request.method === "POST") {
      const auth = request.headers.get("authorization") ?? "";
      if (auth !== `Bearer ${this.env.REALTIME_TOKEN_SECRET}`) {
        return new Response("unauthorized", { status: 401 });
      }
      const payload = await request.text();
      this.broadcast(payload);
      return new Response(null, { status: 204 });
    }

    if (url.pathname === "/members") {
      const userId = url.searchParams.get("userId");
      const members = new Set(this.state.getWebSockets().map((ws) => (ws.deserializeAttachment() as Attachment | null)?.userId));
      return Response.json({ count: members.size, includesYou: userId !== null && members.has(userId) });
    }

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("WebSocket bekleniyor", { status: 426 });
    }

    const userId = url.searchParams.get("userId");
    if (!userId) return new Response("userId gerekli", { status: 400 });

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    this.state.acceptWebSocket(server);
    server.serializeAttachment({ userId } satisfies Attachment);
    this.broadcast(JSON.stringify({ type: "presence", event: "join", userId }), server);

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== "string") return; // İkili çerçeveler şu an desteklenmiyor.
    // Yazıyor göstergesi gibi geçici olaylar doğrudan iletilir. Kalıcı mesajlar Next.js API'sinden geçer.
    this.broadcast(message, ws);
  }

  webSocketClose(ws: WebSocket): void {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (attachment) {
      this.broadcast(JSON.stringify({ type: "presence", event: "leave", userId: attachment.userId }), ws);
    }
    try {
      ws.close();
    } catch {
      // Zaten kapalı olabilir.
    }
  }

  private broadcast(payload: string, exclude?: WebSocket): void {
    for (const ws of this.state.getWebSockets()) {
      if (ws === exclude) continue;
      try {
        ws.send(payload);
      } catch {
        // Bağlantı kopmuş olabilir; bir sonraki temizlikte düşer.
      }
    }
  }
}
