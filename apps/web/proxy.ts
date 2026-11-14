import { NextResponse, type NextRequest } from "next/server";
import { FEATURES } from "@serialanime/shared";

/**
 * Kapalı sistemlerin adreslerini sayfa render edilmeden yönlendirir. Özellik anahtarı
 * açıldığında bu dosyadaki koşullar kendiliğinden devre dışı kalır.
 */
export function proxy(request: NextRequest) {
  if (FEATURES.xpMarket) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname === "/market" || pathname.startsWith("/market/")) {
    return NextResponse.redirect(new URL("/profil", request.url));
  }
  if (pathname === "/moderasyon/ekonomi" || pathname.startsWith("/moderasyon/ekonomi/")) {
    return NextResponse.redirect(new URL("/moderasyon", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/market/:path*", "/moderasyon/ekonomi/:path*"],
};
