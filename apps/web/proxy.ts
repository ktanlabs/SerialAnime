import { NextResponse, type NextRequest } from "next/server";
import { FEATURES } from "@serialanime/shared";

/**
 * Kapalı sistemlerin adreslerini sayfa render edilmeden yönlendirir. Özellik anahtarı
 * açıldığında bu dosyadaki koşullar kendiliğinden devre dışı kalır.
 *
 * Ayrıca API için CORS: mobil ve TV uygulamaları WebView'da `https://localhost` (Android) ya da
 * `capacitor://localhost` (iOS) kaynağından çalışır. Oturum bearer token ile taşındığı için çerez
 * paylaşımı gerekmez; yalnızca bu sabit native kaynaklara izin verilir (joker `*` YOK).
 */
const NATIVE_ORIGINS = new Set([
  "capacitor://localhost",
  "ionic://localhost",
  "http://localhost",
  "https://localhost",
]);

function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Expose-Headers": "set-auth-token",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowedOrigin = origin !== null && NATIVE_ORIGINS.has(origin) ? origin : null;
  const isApi = request.nextUrl.pathname.startsWith("/api/");

  if (isApi && request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: allowedOrigin ? corsHeaders(allowedOrigin) : {} });
  }

  if (!FEATURES.xpMarket) {
    const { pathname } = request.nextUrl;
    if (pathname === "/market" || pathname.startsWith("/market/")) {
      return NextResponse.redirect(new URL("/profil", request.url));
    }
    if (pathname === "/moderasyon/ekonomi" || pathname.startsWith("/moderasyon/ekonomi/")) {
      return NextResponse.redirect(new URL("/moderasyon", request.url));
    }
  }

  const response = NextResponse.next();
  if (isApi && allowedOrigin) {
    for (const [key, value] of Object.entries(corsHeaders(allowedOrigin))) response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/market/:path*", "/moderasyon/ekonomi/:path*"],
};
