/** Hangi dış giriş yöntemlerinin yapılandırıldığı (yalnızca ortam değişkenlerine bakar; istemciye değer sızdırmaz). */
export function isGoogleEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
