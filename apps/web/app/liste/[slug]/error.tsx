"use client";

import { RouteError } from "@/components/ui/route-error";

/** Liste sayfası beklenmeyen bir hatayla düştüğünde: liste bağlamında yeniden dene. */
export default function ListError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Liste sayfası"
      title="Liste şu an açılamıyor"
      description="Liste yüklenirken beklenmeyen bir hata oluştu. Yeniden denemek çoğu zaman yeterli olur; sorun sürerse listelerine dönüp tekrar açabilirsin."
      backHref="/listelerim/listeler"
      backLabel="Listelerime dön"
      logTag="liste-error"
    />
  );
}
