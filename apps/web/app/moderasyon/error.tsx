"use client";

import { RouteError } from "@/components/ui/route-error";

/**
 * Moderasyon segmenti hatası: panelin tüm alt sayfalarını kapsar.
 * Dönüş bağlantısı panele değil ana sayfaya gider — panelin kendisi açılamıyorsa
 * aynı rotaya dönmek döngü olurdu.
 */
export default function ModerationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Moderasyon"
      title="Panel açılamıyor"
      description="Moderasyon verisi okunurken bir sorun oluştu. Yeniden deneyebilirsin; sorun sürerse bu durumu ekip kanalına bildir."
      backHref="/"
      backLabel="Ana sayfaya dön"
      logTag="moderasyon-error"
    />
  );
}
