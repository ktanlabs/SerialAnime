"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

/**
 * Tarayıcıdan uygulamaya dönüş.
 *
 * Google girişi sistem tarayıcısında tamamlanır; tarayıcı sayfası uygulamayı özel
 * şemayla açar. Android'de Chrome, kullanıcı dokunmadan özel şemayı açmaz; bu yüzden
 * bir kez otomatik denenir, sonra büyük düğme gösterilir. Açılmazsa kullanıcı kodu
 * kopyalayıp uygulamadaki "Kodu gir" ekranından girişi tamamlar.
 */
export function HandoffRedirect({ deepLink, code }: { deepLink: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const tried = useRef(false);

  const openApp = useCallback(() => {
    // Android: `intent://` adresi uygulamayı paket adıyla açar, tarayıcı sekmesi kapatılır.
    const isAndroid = /Android/i.test(navigator.userAgent);
    const intent = `intent://auth/handoff?code=${encodeURIComponent(code)}#Intent;scheme=com.serialanime.app;package=com.serialanime.app;end`;
    window.location.href = isAndroid ? intent : deepLink;
  }, [code, deepLink]);

  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    const timer = window.setTimeout(openApp, 250);
    return () => window.clearTimeout(timer);
  }, [openApp]);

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
        <h1 className="text-xl font-bold tracking-tight">Giriş tamamlandı</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Uygulamaya dönmek için aşağıdaki düğmeye dokun.
        </p>

        <button
          type="button"
          onClick={openApp}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-control bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          SerialAnime&apos;i aç
        </button>

        <div className="mt-6 rounded-surface border bg-card p-3 text-left">
          <p className="text-xs font-semibold text-muted-foreground">Uygulama açılmadı mı?</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Kodu kopyala, uygulamada <strong className="font-semibold text-foreground">Giriş &gt; Kodu gir</strong>{" "}
            ekranına yapıştır.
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
