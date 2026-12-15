import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { HandoffCodeForm } from "@/components/auth/HandoffCodeForm";

export const metadata: Metadata = {
  title: "Giriş kodu",
  robots: { index: false, follow: false },
};

/**
 * Tarayıcıda biten Google girişini uygulamada tamamlama ekranı.
 *
 * Tarayıcı uygulamayı açamazsa (ya da kullanıcı "Uygulamaya dön"e basmadıysa) buradaki kodu
 * girer; kod oturum çerezine çevrilir ve hesap tamamlama ekranı açılır. Düzen dikey/yatay
 * her ekrana sığar: tek kart, büyük dokunma hedefleri, dar ekranda taşma yok.
 */
export default function HandoffCodePage() {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_72%)]"
      />

      <header className="relative z-10 flex items-center px-4 py-4 sm:px-8">
        <Link
          href="/giris"
          className="press inline-flex h-10 items-center gap-1.5 rounded-control text-[0.8125rem] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Girişe dön
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6">
        <section className="w-full max-w-md rounded-[1.75rem] border border-border bg-card p-5 shadow-surface sm:p-7">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
              <KeyRound className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-secondary text-[1.4rem] font-bold leading-tight tracking-[-0.03em] sm:text-[1.6rem]">
              Tarayıcıdan giriş yaptın mı?
            </h1>
            <p className="mt-2 max-w-[36ch] text-sm leading-relaxed text-muted-foreground">
              Tarayıcı sayfasındaki kodu aşağıya yapıştır; girişin uygulamada tamamlanır.
            </p>
          </div>

          <div className="mt-6">
            <HandoffCodeForm />
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-border bg-background/60 p-3 text-left">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Kod tek kullanımlıktır ve yalnızca 5 dakika geçerlidir. SerialAnime çalışanları dahil
              kimse senden bu kodu istemez.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
