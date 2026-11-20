"use client";

import { RouteError } from "@/components/ui/route-error";

/**
 * Kök hata ekranı.
 *
 * Sunucu bileşenlerinde yakalanmamış bir hata olursa Next.js bu dosyayı gösterir.
 * Görsel dil ve eylemler ortak `RouteError` bileşeninden gelir; burada yalnızca
 * kök sayfaya uygun metin verilir.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Bir şeyler ters gitti"
      title="Sayfa yüklenemedi"
      description="Bu sayfa açılırken beklenmeyen bir hata oluştu. Yeniden denemek çoğu zaman yeterli olur; sorun sürerse birkaç dakika sonra tekrar bakabilirsin."
      backHref="/"
      backLabel="Ana sayfaya dön"
      logTag="app-error"
    />
  );
}
