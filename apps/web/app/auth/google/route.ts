import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/auth";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { SITE_URL } from "@/lib/core/site";

export const dynamic = "force-dynamic";

/**
 * Google girişini **sistem tarayıcısında** başlatır.
 *
 * Neden ayrı bir uç nokta: uygulama WebView'ında `signIn.social` çağrılırsa OAuth
 * `state` çerezi WebView'a yazılır. Yönlendirme sistem tarayıcısında açıldığı için
 * geri dönüşte bu çerez bulunmaz ve giriş reddedilir. Bu yol, akışın tamamını
 * tarayıcıda başlatır: çerez tarayıcıya yazılır, geri dönüş de tarayıcıda biter.
 *
 * `d` = uygulamanın beklediği tek kullanımlık anahtar. Giriş bitince
 * `/auth/handoff?d=…` oturumu bu anahtara yazar; uygulama anahtarı yoklar.
 */
export async function GET(request: NextRequest) {
  const failure = NextResponse.redirect(new URL("/giris?google=hata", SITE_URL));
  if (!isGoogleEnabled()) return failure;

  const key = request.nextUrl.searchParams.get("d")?.trim() ?? "";
  const callbackURL = key
    ? `/auth/handoff?d=${encodeURIComponent(key.slice(0, 200))}`
    : "/auth/handoff";

  try {
    const authResponse = await auth.api.signInSocial({
      headers: request.headers,
      body: {
        provider: "google",
        callbackURL,
        errorCallbackURL: "/giris?google=hata",
        disableRedirect: true,
      },
      asResponse: true,
    });

    const data = (await authResponse.json().catch(() => null)) as { url?: string } | null;
    if (!data?.url) return failure;

    const redirect = NextResponse.redirect(data.url);
    // Better Auth'un yazdığı OAuth durum çerezleri bu yanıtla tarayıcıya gider.
    for (const cookie of authResponse.headers.getSetCookie()) {
      redirect.headers.append("set-cookie", cookie);
    }
    return redirect;
  } catch {
    return failure;
  }
}
