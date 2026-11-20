"use client";

import { RouteError } from "@/components/ui/route-error";

/** Gönderi dizisi: gönderi ya da yanıtlar okunamazsa akışa dönüş sunulur. */
export default function PostThreadError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Topluluk"
      title="Gönderi şu an açılamıyor"
      description="Gönderi ve yanıtları yüklenirken bir sorun oluştu. Yeniden deneyebilir ya da akıştan başka bir gönderiye bakabilirsin."
      backHref="/topluluk"
      backLabel="Akışa dön"
      logTag="gonderi-error"
    />
  );
}
