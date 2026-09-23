/**
 * Presence gibi salt-okunur HTTP uç noktaları tarayıcıdan (ör. profil sayfası) çağrılabilir.
 * `ALLOWED_ORIGIN`, Next.js dağıtımının kendi env değişkeninden (`NEXT_PUBLIC_SITE_URL`) gelmeli;
 * burada derleme zamanı sabit yerine çalışma zamanı parametresi olarak bırakıldı (bkz. index.ts).
 */
export function corsHeaders(origin: string | null, allowedOrigin: string): HeadersInit {
  if (!origin || origin !== allowedOrigin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}
