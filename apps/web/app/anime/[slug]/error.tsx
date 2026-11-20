"use client";

import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/kit";

/**
 * Anime detay sayfası hatası.
 *
 * Kök hata ekranı yerine bu sayfaya özgü metin gösterilir: kullanıcı hangi içeriğe
 * ulaşamadığını bilir ve kataloğa dönebilir. Hata kimliği destek için görünür kalır.
 */
export default function AnimeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[anime-error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[50vh] w-full max-w-lg flex-col items-center justify-center gap-3 py-14 text-center"
    >
      <span className="grid size-12 place-items-center rounded-xl bg-destructive/12 text-destructive">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      <p className="eyebrow mt-1">Anime sayfası</p>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Bu anime şu an açılamıyor</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
        Künye yüklenirken bir sorun oluştu. Yeniden deneyebilir ya da katalogdan başka bir anime seçebilirsin.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset} className="h-11 gap-2 font-semibold">
          <RefreshCw className="size-4" aria-hidden="true" />
          Yeniden dene
        </Button>
        <ButtonLink href="/anime" variant="secondary">
          Kataloğa dön
        </ButtonLink>
      </div>
      {error.digest ? <p className="mt-1 font-mono text-[0.7rem] text-muted-foreground">Hata kimliği: {error.digest}</p> : null}
    </div>
  );
}
