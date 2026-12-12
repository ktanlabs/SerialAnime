"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/kit";

/* ---------------------------------------------------------------------------
   Rota hata ekranı.

   Her segmentin `error.tsx` dosyası bu bileşeni kullanır: aynı görsel dil, aynı
   eylemler (yeniden dene + çıkış bağlantısı), aynı erişilebilirlik davranışı.
   Sayfaya özgü olan tek şey metinler ve dönüş bağlantısıdır.

   Hata kimliği (`digest`) kullanıcıya gösterilir: destek isterken paylaşabilir.
   Teknik ayrıntı yalnızca konsola yazılır.
   --------------------------------------------------------------------------- */

interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  /** Sayfanın üstündeki küçük yön etiketi (ör. "Topluluk"). */
  eyebrow?: string;
  title: string;
  description: ReactNode;
  backHref: string;
  backLabel: string;
  /** Konsol günlüğünde hatanın hangi sayfadan geldiğini ayırt eder. */
  logTag: string;
}

export function RouteError({
  error,
  reset,
  eyebrow,
  title,
  description,
  backHref,
  backLabel,
  logTag,
}: RouteErrorProps) {
  useEffect(() => {
    console.error(`[${logTag}]`, error.digest ?? "", error.message);
  }, [error, logTag]);

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[50vh] w-full max-w-lg flex-col items-center justify-center gap-3 py-14 text-center"
    >
      <span className="grid size-12 place-items-center rounded-surface bg-destructive/12 text-destructive">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      {eyebrow ? <p className="kicker mt-1">{eyebrow}</p> : null}
      <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset} className="h-11 gap-2 font-semibold">
          <RefreshCw className="size-4" aria-hidden="true" />
          Yeniden dene
        </Button>
        <ButtonLink href={backHref} variant="secondary">
          {backLabel}
        </ButtonLink>
      </div>
      {error.digest ? (
        <p className="mt-1 font-mono text-[0.7rem] text-muted-foreground">Hata kimliği: {error.digest}</p>
      ) : null}
    </div>
  );
}
