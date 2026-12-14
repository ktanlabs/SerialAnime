"use client";

import { useState, useSyncExternalStore } from "react";
import { Copy, ExternalLink } from "lucide-react";

/**
 * Tarayıcıdan uygulamaya dönüş.
 *
 * Google girişi sistem tarayıcısında tamamlanır; tarayıcı sayfası uygulamayı özel
 * şemayla açar. Android Chrome, kullanıcı dokunmadan özel şemayı açmaz: bu yüzden
 * bağlantı gerçek bir `<a>` öğesidir (dokunuş = kullanıcı hareketi). Açılmazsa kod
 * kopyalanıp uygulamadaki "Kodu gir" ekranından giriş tamamlanır.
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
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-10">
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/12 text-primary">
          <ExternalLink className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-bold tracking-tight">Giriş tamamlandı</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {automatic
            ? "Uygulama bağlantıyı kendisi alıyor. Bu sekmeyi kapatıp uygulamaya dönebilirsin."
            : "Uygulamaya dönmek için aşağıdaki düğmeye dokun."}
        </p>

        <a
          href={target}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-control bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          SerialAnime&apos;i aç
        </a>

        <div className={automatic ? "mt-6 rounded-surface border bg-card p-3 text-left opacity-70" : "mt-6 rounded-surface border bg-card p-3 text-left"}>
          <p className="text-xs font-semibold text-muted-foreground">
            {automatic ? "Yedek yol" : "Uygulama açılmadı mı?"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {automatic
              ? "Uygulama açılmazsa kodu kopyala, Giriş › Kodu gir ekranına yapıştır."
              : "Kodu kopyala, uygulamada Giriş › Kodu gir ekranına yapıştır. Kod 5 dakika geçerlidir."}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="field h-10 min-w-0 flex-1 truncate font-mono text-xs leading-10">{code}</code>
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="Kodu kopyala"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control border bg-secondary px-3 text-xs font-semibold hover:bg-muted"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              {copied ? "Kopyalandı" : "Kopyala"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
