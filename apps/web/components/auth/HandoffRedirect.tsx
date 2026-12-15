"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Check, Copy, KeyRound, Loader2, Smartphone } from "lucide-react";

/**
 * Tarayıcıdan uygulamaya dönüş ekranı.
 *
 * Google girişi sistem tarayıcısında tamamlanır. Uygulama kendi anahtarıyla (`?d=…`) girişi
 * sessizce alır; yine de kullanıcıya her zaman iki yol kalır: uygulamayı aç ya da kodu
 * uygulamadaki "Kodu gir" ekranına yapıştır. Android Chrome özel şemayı kendiliğinden
 * açmadığı için bağlantı gerçek bir `<a>` öğesidir (dokunuş = kullanıcı hareketi).
 */
export function HandoffRedirect({
  deepLink,
  code,
  automatic = false,
}: {
  deepLink: string;
  code: string;
  /** Uygulama bu girişi kendisi alıyor: kullanıcı kod kopyalamaz. */
  automatic?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  // Sunucuda bilinmez; ilk boyamada false, bağlantı kurulunca gerçek değer gelir.
  const isAndroid = useSyncExternalStore(
    () => () => undefined,
    () => /Android/i.test(navigator.userAgent),
    () => false,
  );

  const intent = `intent://auth/handoff?code=${encodeURIComponent(code)}#Intent;scheme=com.serialanime.app;package=com.serialanime.app;end`;
  const target = isAndroid ? intent : deepLink;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-8 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_72%)]"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-[1.75rem] border border-border bg-card p-5 shadow-surface sm:p-7">
          <div className="flex flex-col items-center text-center">
            <span className="relative grid size-16 place-items-center rounded-2xl bg-primary/12 text-primary">
              <Smartphone className="size-7" aria-hidden="true" />
              {automatic ? (
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                </span>
              ) : null}
            </span>
            <h1 className="mt-4 font-secondary text-[1.55rem] font-bold leading-tight tracking-[-0.03em] sm:text-[1.75rem]">
              Giriş tamamlandı
            </h1>
            <p className="mt-2 max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
              {automatic
                ? "Uygulama girişi kendisi alıyor. Uygulamaya döndüğünde hazır olacak; bu sekmeyi kapatabilirsin."
                : "Uygulamaya dönmek için aşağıdaki düğmeye dokun."}
            </p>
          </div>

          <a
            href={target}
            className="press mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-primary text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Smartphone className="size-4" aria-hidden="true" />
            Uygulamaya dön
          </a>

          {isAndroid ? (
            <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">
              Düğme uygulamayı açmazsa aşağıdaki kodu kopyala, uygulamada{" "}
              <strong className="font-semibold text-foreground">Giriş › Kodu gir</strong> ekranına yapıştır.
            </p>
          ) : null}

          <div className="mt-6 rounded-2xl border border-dashed border-border bg-background/60 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                {automatic ? "Yedek yol · kodu gir" : "Ya da kodu gir"}
              </p>
              <Link
                href="/auth/kod"
                className="press inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[0.7rem] font-semibold text-foreground transition-colors hover:bg-accent"
              >
                <KeyRound className="size-3.5" aria-hidden="true" />
                Kodu gir
              </Link>
            </div>

            <code
              aria-label="Giriş kodu"
              className="mt-2.5 block select-all break-all rounded-xl border border-border bg-card px-3 py-2.5 text-center font-mono text-[0.72rem] leading-relaxed text-foreground sm:text-xs"
            >
              {code}
            </code>

            <button
              type="button"
              onClick={() => void copy()}
              className="press mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-control border border-border bg-card text-[0.8125rem] font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copied ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? "Kopyalandı" : "Kodu kopyala"}
            </button>

            <p className="mt-2.5 text-center text-[0.7rem] leading-relaxed text-muted-foreground">
              Kod tek kullanımlıktır ve 5 dakika geçerlidir. Kodu kimseyle paylaşma.
            </p>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Uygulama açılmazsa{" "}
          <Link href="/auth/kod" className="font-semibold text-primary">
            kodu buradan gir
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
