"use client";

import { useEffect } from "react";

/**
 * Faz 0: yalnızca kayıt. Service worker şimdilik önbellekleme yapmaz;
 * precache/offline stratejisi Serwist ile eklenecek (bkz. docs/adr/0002-faz0-service-worker.md).
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        /* Kayıt başarısız olsa da uygulama çalışmaya devam eder. */
      });
  }, []);

  return null;
}
