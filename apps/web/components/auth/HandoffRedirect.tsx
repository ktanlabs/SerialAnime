"use client";

import { useEffect } from "react";

export function HandoffRedirect({ deepLink }: { deepLink: string }) {
  useEffect(() => {
    // Tarayıcıdan uygulamaya geçiş: özel şema ile aç.
    const timer = window.setTimeout(() => {
      window.location.href = deepLink;
    }, 50);
    return () => window.clearTimeout(timer);
  }, [deepLink]);

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 text-center">
      <div className="max-w-sm">
        <p className="text-sm text-muted-foreground">
          Uygulamaya dönülüyor… Açılmazsa aşağıdaki bağlantıyı kullan.
        </p>
        <a
          href={deepLink}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-control bg-primary px-6 text-sm font-bold text-primary-foreground"
        >
          Uygulamayı aç
        </a>
      </div>
    </main>
  );
}