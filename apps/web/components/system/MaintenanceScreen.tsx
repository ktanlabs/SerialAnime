"use client";

import { useState } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
  /** Sayfa bazlı bakım (site geneli değil): ana sayfaya dönüş yolu gösterilir. */
  pageScoped?: boolean;
}

/**
 * Bakım ekranı — tek başlık, tek cümle, tek eylem.
 *
 * Durum listesi, etkilenen alanlar ve istatistik kutuları yok: kullanıcı yalnızca
 * ne olduğunu ve ne yapabileceğini görür.
 */
export function MaintenanceScreen({ title = "Kısa bir ara", message, pageScoped = false }: MaintenanceScreenProps) {
  const [refreshing, setRefreshing] = useState(false);

  function refresh() {
    setRefreshing(true);
    window.setTimeout(() => window.location.reload(), 300);
  }

  return (
    <section aria-labelledby="bakim-baslik" className="flex w-full max-w-sm flex-col items-center text-center">
      <BrandLockup />

      <h1
        id="bakim-baslik"
        className="mt-8 text-[1.6rem] font-bold tracking-tight text-balance sm:text-3xl"
      >
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
        {message?.trim() || "Kısa bir çalışma yapıyoruz. Birkaç dakika sonra tekrar dene."}
      </p>

      <div className="mt-8 flex w-full flex-col gap-2">
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
          {refreshing ? "Yenileniyor…" : "Yenile"}
        </button>
        {pageScoped ? (
          <Link
            href="/"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            <Home className="size-4" aria-hidden="true" />
            Ana sayfa
          </Link>
        ) : null}
      </div>
    </section>
  );
}
