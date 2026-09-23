export interface Env {
  USER_HUB: DurableObjectNamespace;
  CHAT_ROOM: DurableObjectNamespace;
  /** Next.js ile PAYLAŞILAN sır: bağlantı token'ını ve sunucudan-sunucuya yayın isteklerini doğrular. */
  REALTIME_TOKEN_SECRET: string;
  /** Salt-okunur HTTP uç noktalarına (presence, üye sayısı) tarayıcıdan erişime izin verilen tek köken. */
  ALLOWED_ORIGIN: string;
}
