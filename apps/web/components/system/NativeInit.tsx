"use client";

import { useEffect } from "react";
import { hideStatusBar, hapticImpact, isNativeApp, refreshTvStatus } from "@/lib/platform/capacitor";

export function NativeInit() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    const listeners: { preventContext?: (e: Event) => void; hapticOnClick?: (e: MouseEvent) => void } = {};

    void (async () => {
      const tv = await refreshTvStatus();
      if (cancelled || tv) return;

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

      listeners.preventContext = preventContext;
      listeners.hapticOnClick = hapticOnClick;

      document.addEventListener("contextmenu", preventContext);
      document.addEventListener("click", hapticOnClick, true);
    })();

    return () => {
      cancelled = true;
      if (listeners.preventContext) document.removeEventListener("contextmenu", listeners.preventContext);
      if (listeners.hapticOnClick) document.removeEventListener("click", listeners.hapticOnClick, true);
    };
  }, []);

  return null;
}