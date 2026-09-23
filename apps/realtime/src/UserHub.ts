import type { Env } from "./env";

/**
 * Kullanıcı başına BİR Durable Object (isim: userId). Kullanıcının açık sekmelerinden gelen
 * WebSocket bağlantılarını Hibernation API ile tutar: bağlantı boştayken DO uykuya dalar,
 * süre ücreti üretmez; yalnızca mesaj gelince uyanır (ücretsiz katman bütçesi için önemli).
 *
 * DOĞRULANMADI: Hibernation API (`acceptWebSocket`, `getWebSockets`) güncel Cloudflare Workers
 * dokümanıyla karşılaştırılmadan dağıtılmamalı (bu ortamda ağ erişimi yok).
 */
export class UserHub implements DurableObject {
  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/status") {
      return Response.json({ online: this.state.getWebSockets().length > 0 });
    }

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("WebSocket bekleniyor", { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    // Hibernation API: `server`'ı elde tutmak yerine DO'ya devrediyoruz; DO uyuyabilir, bağlantı açık kalır.
    this.state.acceptWebSocket(server);

    return new Response(null, { status: 101, webSocket: client });
  }

  /** İstemciden şimdilik yalnızca "ping" bekleniyor (bağlantı canlılığı); asıl veri akışı ChatRoom'dadır. */
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message === "string" && message === "ping") ws.send("pong");
  }

  webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean): void {
    try {
      ws.close(code, reason);
    } catch {
      // Bağlantı zaten kapalı olabilir.
    }
  }
}
