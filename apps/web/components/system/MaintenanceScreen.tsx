"use client";

import { useState } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
  /**
   * Sayfa bazlı bakım (site geneli değil): yalnızca bu bölüm kapalı olduğu için ana sayfaya
   * dönüş yolu gösterilir. Site geneli bakımda ana sayfa da kapalıdır, düğme çizilmez.
   */
  pageScoped?: boolean;
}

/**
 * Bakım modunda gösterilen tek ekran.
 *
 * Unbound dilinde: sayfa zemini, tek yüzeyli kart, kapsül eylemler. Mavi degrade,
 * bulut ve cam yok — durum yazıyla ve marka rengiyle anlatılır. Navbar, alt çubuk,
 * duyurular ve tüm etkileşimli arayüz AppShell tarafından gizlenir.
 */
export function MaintenanceScreen({ title = "Kısa bir ara", message, pageScoped = false }: MaintenanceScreenProps) {
  const [refreshing, setRefreshing] = useState(false);

  function refresh() {
    setRefreshing(true);
    // Kısa bir bekleme: düğme anında kaybolmasın, basıldığı görülsün.
    window.setTimeout(() => window.location.reload(), 350);
  }

  return (
    <section
      aria-label="Bakım modu"
      className="w-full max-w-lg rounded-surface border bg-card p-6 text-center shadow-surface sm:p-10"
    >
      <div className="flex flex-col items-center gap-6">
        <BrandLockup />

        <div className="flex flex-col items-center gap-3">
          <p className="kicker flex items-center gap-2">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/50" />
              <span className="relative size-2 rounded-full bg-primary" />
            </span>
            Bakım modu
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>

          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
            {message?.trim() ||
              "Yayını bir süreliğine durdurduk. Kısa bir çalışmanın ardından kaldığımız yerden devam edeceğiz."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:max-w-xs">
          <Button onClick={refresh} disabled={refreshing} size="lg" className="w-full">
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
            {refreshing ? "Yenileniyor…" : "Sayfayı yenile"}
          </Button>

          {pageScoped ? (
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}
            >
              <Home className="size-4" aria-hidden="true" />
              Ana sayfaya dön
            </Link>
          ) : null}
        </div>

        <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
          Hesabın, listelerin ve izleme geçmişin olduğu gibi korunur.
        </p>
      </div>
    </section>
  );
}
