"use client";

import { useEffect } from "react";
import { isNativeApp, refreshTvStatus } from "@/lib/platform/capacitor";

export function PushRegistration() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    let tokenListener: { remove?: () => void } | undefined;

    void (async () => {
      const tv = await refreshTvStatus();
      if (cancelled || tv) return;

      const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
      const pn = cap?.Plugins?.PushNotifications as
        | {
            requestPermissions?: () => Promise<{ receive?: string }>;
            register?: () => Promise<void>;
            addListener?: (event: string, cb: (ev: { value?: string }) => void) => { remove?: () => void };
          }
        | undefined;
      if (!pn) return;

      const run = async () => {
        try {
          const perm = await pn.requestPermissions?.();
          if (perm?.receive !== "granted") return;
          await pn.register?.();
        } catch {
          /* no-op */
        }
      };

      tokenListener = pn.addListener?.("registration", async (ev: { value?: string }) => {
        if (cancelled || !ev?.value) return;
        const platform = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "ios" : "android";
        try {
          await fetch("/api/notifications/push-token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ token: ev.value, platform }),
          });
        } catch {
          /* no-op */
        }
      });

      void run();
    })();

    return () => {
      cancelled = true;
      tokenListener?.remove?.();
    };
  }, []);

  return null;
}