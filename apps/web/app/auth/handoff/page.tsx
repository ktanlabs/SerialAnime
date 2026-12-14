import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { createMobileHandoffToken } from "@/lib/auth/mobile-handoff";
import { approvePairing, readAuthSessionCookie } from "@/lib/auth/pairing";
import { HandoffRedirect } from "@/components/auth/HandoffRedirect";

interface PageProps {
  searchParams: Promise<{ d?: string }>;
}

/**
 * Google girişinin tarayıcıda bittiği sayfa.
 *
 * Giriş sistem tarayıcısında tamamlanır: tarayıcı çerezleri uygulamanın WebView
 * çerezlerinden ayrıdır. Bu yüzden iki yol birlikte çalışır:
 *
 *  1. **Otomatik (kod yok):** Uygulama, tarayıcıyı açmadan önce `/api/pair/start` ile
 *     tek kullanımlık bir anahtar üretir ve `?d=<anahtar>` olarak bu sayfaya taşır.
 *     Sayfa, taze oturum çerezini o anahtara yazar. Uygulama `/api/pair/status`u
 *     yoklar ve çerezi kendisi alır. Kullanıcı hiçbir şey kopyalamaz.
 *  2. **Yedek:** Derin bağlantı (uygulamayı doğrudan açar) ya da ekrandaki kod.
 */
export default async function MobileHandoffPage({ searchParams }: PageProps) {
  const { d } = await searchParams;
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.session?.token) {
    redirect("/giris?google=hata");
  }

  // Uygulamanın beklediği anahtar varsa oturum çerezi doğrudan ona aktarılır.
  const handoffKey = typeof d === "string" ? d.trim() : "";
  if (handoffKey && handoffKey.length <= 200) {
    const cookie = readAuthSessionCookie(requestHeaders.get("cookie"));
    if (cookie) {
      await approvePairing({ secret: handoffKey, userId: session.user.id, cookie }).catch(
        () => "not_found" as const,
      );
    }
  }

  const code = createMobileHandoffToken(session.session.token);
  const deepLink = `com.serialanime.app://auth/handoff?code=${encodeURIComponent(code)}`;
  return <HandoffRedirect deepLink={deepLink} code={code} automatic={Boolean(handoffKey)} />;
}
