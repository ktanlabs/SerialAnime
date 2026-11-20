"use client";

import { RouteError } from "@/components/ui/route-error";

/** Liderlik tablosu: sıralama okunamazsa liste yerine açıklayıcı ekran. */
export default function LeaderboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Topluluk"
      title="Liderlik tablosu açılamıyor"
      description="Sıralama hesaplanırken bir sorun oluştu. Yeniden denemek genelde yeterli; sorun sürerse akışa göz atabilirsin."
      backHref="/topluluk"
      backLabel="Topluluğa dön"
      logTag="liderlik-error"
    />
  );
}
