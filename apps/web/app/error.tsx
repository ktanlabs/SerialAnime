"use client";

import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

import { ButtonLink } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

/**
 * Kök hata ekranı.
 *
 * Sunucu bileşenlerinde yakalanmamış bir hata olursa Next.js bu dosyayı gösterir. Metin
 * teknik ayrıntı vermez (kullanıcıya anlamlı değil), ama hata kimliği gösterilir: kullanıcı
 * destek isterken bu kimliği paylaşabilir. Teknik ayrıntı konsola düşer.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app-error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center gap-3 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-destructive/12 text-destructive">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </span>
      <p className="eyebrow mt-2">Bir şeyler ters gitti</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sayfa yüklenemedi</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
        Bu sayfa açılırken beklenmeyen bir hata oluştu. Yeniden denemek çoğu zaman yeterli olur; sorun
        sürerse birkaç dakika sonra tekrar bakabilirsin.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset} className="gap-2 font-semibold">
          <RefreshCw className="size-4" aria-hidden="true" />
          Yeniden dene
        </Button>
        <ButtonLink href="/" variant="secondary">
          Ana sayfaya dön
        </ButtonLink>
      </div>
      {error.digest ? (
        <p className="mt-2 font-mono text-[0.7rem] text-muted-foreground">Hata kimliği: {error.digest}</p>
      ) : null}
    </div>
  );
}
