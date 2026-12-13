import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HandoffCodeForm } from "@/components/auth/HandoffCodeForm";
import { Page } from "@/components/ui/kit";

export const metadata: Metadata = {
  title: "Giriş kodu",
  robots: { index: false, follow: false },
};

/**
 * Tarayıcıda biten Google girişini uygulamada tamamlama ekranı.
 *
 * Tarayıcı uygulamayı açamazsa kullanıcı buradaki kodu yapıştırır; kod oturum
 * çerezine çevrilir ve hesap tamamlama ekranı açılır.
 */
export default function HandoffCodePage() {
  return (
    <Page width="narrow" className="gap-5 py-6">
      <Link
        href="/giris"
        className="press inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Girişe dön
      </Link>
      <div>
        <h1 className="text-[1.5rem] font-bold tracking-tight">Tarayıcıdan giriş yaptın mı?</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Tarayıcıdaki sayfada yazan kodu buraya yapıştır. Kod 5 dakika geçerlidir.
        </p>
      </div>
      <HandoffCodeForm />
    </Page>
  );
}
