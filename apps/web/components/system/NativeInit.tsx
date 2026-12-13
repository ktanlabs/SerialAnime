"use client";

import { useEffect } from "react";
import { hideStatusBar, hapticImpact, isNativeApp, isTv } from "@/lib/platform/capacitor";

/**
 * Capacitor uygulaması içinde çalışırken native arayüzü uygulama gibi hissettirir:
 * durum çubuğunu gizler, uzun basmada seçim/menü açılmasını engeller, düğme
 * dokunuşlarında haptic tetikler. Tarayıcıda hiçbir şey yapmaz.
 */
export function NativeInit() {
  useEffect(() => {
    if (!isNativeApp()) return;
    // TV'de durum çubuğu ve haptic yok; gereksiz native çağrıları atla.
    if (isTv()) return;

    void hideStatusBar();
    document.documentElement.classList.add("native-app");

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

    document.addEventListener("contextmenu", preventContext);
    document.addEventListener("click", hapticOnClick, true);

    return () => {
      document.removeEventListener("contextmenu", preventContext);
      document.removeEventListener("click", hapticOnClick, true);
    };
  }, []);

  return null;
}