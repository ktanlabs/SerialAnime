"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface ErrorStateProps {
  title: string;
  description: ReactNode;
  /** Hataya rağmen gidilebilecek ikincil yol (ör. kataloğa dön). */
  action?: ReactNode;
  className?: string;
}

/**
 * Sunucu hatası bloğu: boş durumdan ayrı durur — "kayıt yok" değil, "okunamadı".
 *
 * "Yeniden dene" istemcide `router.refresh()` çağırır; sayfanın sunucu bileşeni
 * yeniden çalışır, kullanıcı adresini ve süzgecini kaybetmez.
 */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-2 rounded-surface border border-destructive/30 bg-destructive/6 px-4 py-5 shadow-surface sm:px-6 sm:py-7",
        className,
      )}
    >
      <span
        className="grid size-11 place-items-center rounded-full border border-destructive/25 bg-destructive/10 text-destructive"
        aria-hidden="true"
      >
        <TriangleAlert className="size-5" />
      </span>
      <p className="mt-1 text-base font-semibold text-foreground">{title}</p>
      <p className="max-w-[46ch] text-[0.8125rem] leading-relaxed text-muted-foreground text-pretty sm:text-sm">
        {description}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => startTransition(() => router.refresh())}
          disabled={pending}
          className={cn(buttonVariants({ variant: "default", size: "sm" }), "font-semibold")}
        >
          <RotateCcw className={cn("size-4", pending && "animate-spin")} aria-hidden="true" />
          {pending ? "Yeniden deneniyor…" : "Yeniden dene"}
        </button>
        {action}
      </div>
    </div>
  );
}
