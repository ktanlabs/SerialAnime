"use client";

import { useEffect } from "react";
import { isNativeApp, isTv } from "@/lib/platform/capacitor";

/**
 * Capacitor uygulamasında cihaz push bildirimlerini kaydeder. Tarayıcıda hiçbir şey yapmaz.
 * Token alınca sunucuya (`/api/notifications/push-token`) gönderilir.
 */
export function PushRegistration() {
  useEffect(() => {
    if (!isNativeApp()) return;
    // TV'de push bildirimi kullanılmaz.
    if (isTv()) return;
    const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
    const pn = cap?.Plugins?.PushNotifications as
      | {
          requestPermissions?: () => Promise<{ receive?: string }>;
          register?: () => Promise<void>;
          addListener?: (event: string, cb: (ev: { value?: string }) => void) => { remove?: () => void };
        }
      | undefined;
    if (!pn) return;

    let cancelled = false;

    const run = async () => {
      try {
        const perm = await pn.requestPermissions?.();
        if (perm?.receive !== "granted") return;
        await pn.register?.();
      } catch {
        /* no-op */
      }
    };

    const tokenListener = pn.addListener?.("registration", async (ev: { value?: string }) => {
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

    run();

    return () => {
      cancelled = true;
      tokenListener?.remove?.();
    };
  }, []);

  return null;
}