"use client";

import { useEffect } from "react";
import { hapticImpact, isNativeApp, refreshTvStatus, showStatusBar } from "@/lib/platform/capacitor";

export function NativeInit() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    const listeners: { preventContext?: (e: Event) => void; hapticOnClick?: (e: MouseEvent) => void; themeObserver?: MutationObserver } = {};

    void (async () => {
      const tv = await refreshTvStatus();
      if (cancelled || tv) return;

      // Normal sayfalarda durum çubuğu görünür ve içeriğin üstüne binmez. Yalnızca tam ekran
      // oynatıcı gizler; çıkışta yeniden görünür hâle getirilir.
      void showStatusBar();
      document.documentElement.classList.add("native-app");

      // Tema değiştiğinde durum çubuğu ikon rengini güncelle.
      const themeObserver = new MutationObserver(() => {
        void showStatusBar();
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      listeners.themeObserver = themeObserver;

      const preventContext = (event: Event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("img, button, a")) {
          event.preventDefault();
        }
      };

      const hapticOnClick = (event: MouseEvent) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("button, a, [role='button']")) {
          void hapticImpact("light");
        }
      };

      listeners.preventContext = preventContext;
      listeners.hapticOnClick = hapticOnClick;

      document.addEventListener("contextmenu", preventContext);
      document.addEventListener("click", hapticOnClick, true);
    })();

    return () => {
      cancelled = true;
      if (listeners.preventContext) document.removeEventListener("contextmenu", listeners.preventContext);
      if (listeners.hapticOnClick) document.removeEventListener("click", listeners.hapticOnClick, true);
      listeners.themeObserver?.disconnect();
    };
  }, []);

  return null;
}