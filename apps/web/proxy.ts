import { NextResponse, type NextRequest } from "next/server";
import { FEATURES } from "@serialanime/shared";
import { SITE_CLOSED } from "@/lib/core/site";

/**
 * Süreç kapıları.
 *
 * 1. Proje kapalıyken (`SITE_CLOSED`) her adres `/iptal` kapanış sayfasına yazılır (rewrite):
 *    ziyaretçi hangi bağlantıya tıklarsa tıklasın aynı duyuruyu görür, akış hiç render edilmez.
 *    Varlık istekleri (JS, CSS, görsel, manifest) bu kuralın dışında kalır.
 * 2. Kapalı sistemlerin adresleri sayfa render edilmeden yönlendirilir; özellik anahtarı
 *    açıldığında bu koşullar kendiliğinden devre dışı kalır.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (SITE_CLOSED) {
    if (pathname === "/iptal") return NextResponse.next();
    // Uzantılı istekler dosyadır (görsel, yazı tipi, manifest): sayfaya çevrilmez.
    if (/\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();
    return NextResponse.rewrite(new URL("/iptal", request.url));
  }

  if (FEATURES.xpMarket) return NextResponse.next();

  if (pathname === "/market" || pathname.startsWith("/market/")) {
    return NextResponse.redirect(new URL("/profil", request.url));
  }
  if (pathname === "/moderasyon/ekonomi" || pathname.startsWith("/moderasyon/ekonomi/")) {
    return NextResponse.redirect(new URL("/moderasyon", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|brand|icons|icon.png|apple-icon.png|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|sw.js).*)",
  ],
};
