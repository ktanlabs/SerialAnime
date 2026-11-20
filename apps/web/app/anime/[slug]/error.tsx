"use client";

import { RouteError } from "@/components/ui/route-error";

/**
 * Anime detay sayfası hatası.
 *
 * Kök hata ekranı yerine bu sayfaya özgü metin gösterilir: kullanıcı hangi
 * içeriğe ulaşamadığını bilir ve kataloğa dönebilir.
 */
export default function AnimeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Anime sayfası"
      title="Bu anime şu an açılamıyor"
      description="Künye yüklenirken bir sorun oluştu. Yeniden deneyebilir ya da katalogdan başka bir anime seçebilirsin."
      backHref="/anime"
      backLabel="Kataloğa dön"
      logTag="anime-error"
    />
  );
}
