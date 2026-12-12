"use client";

import { useState } from "react";
import Link from "next/link";
import { Home, RefreshCw, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
  /** Sayfa bazlı bakım (site geneli değil): yalnızca bu bölüm kapalı olduğu için ana sayfaya dönüş yolu gösterilir. */
  pageScoped?: boolean;
}

const AFFECTED = [
  "Ana sayfa ve akış",
  "Topluluk gönderileri",
  "Mesajlaşma ve bildirimler",
  "Katalog ve arama",
];

/** Bakım modunda gösterilen tek ekran. */
export function MaintenanceScreen({ title = "Kısa bir ara", message, pageScoped = false }: MaintenanceScreenProps) {
  const [refreshing, setRefreshing] = useState(false);

  function refresh() {
    setRefreshing(true);
    window.setTimeout(() => window.location.reload(), 350);
  }

  return (
    <section
      aria-label="Bakım modu"
      className="w-full max-w-xl rounded-surface border bg-card p-6 shadow-surface sm:p-10"
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <BrandLockup />
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-secondary/60 px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/50" />
              <span className="relative size-2 rounded-full bg-primary" />
            </span>
            Bakım
          </span>
        </div>

        <div className="flex flex-col gap-3">
          <span className="grid size-12 place-items-center rounded-surface bg-primary/10 text-primary">
            <Wrench className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h1>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
            {message?.trim() ||
              "Yayını bir süreliğine durdurduk. Kısa bir çalışmanın ardından kaldığımız yerden devam edeceğiz."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-control border bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              Durum
            </p>
            <p className="mt-1 text-sm font-semibold">Çalışmalar sürüyor</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Genellikle birkaç dakika sürer.</p>
          </div>
          <div className="rounded-control border bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
              Verilerin
            </p>
            <p className="mt-1 text-sm font-semibold">Güvende</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Hesap, liste ve geçmiş korunur.</p>
          </div>
        </div>

        <div className="rounded-control border bg-card p-3">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">Etkilenen alanlar</p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {AFFECTED.map((item) => (
              <li key={item} className="flex items-center gap-2 text-xs text-foreground/80">
                <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex w-full flex-col gap-2 sm:max-w-xs">
          <Button onClick={refresh} disabled={refreshing} size="lg" className="w-full">
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
            {refreshing ? "Yenileniyor…" : "Sayfayı yenile"}
          </Button>
          {pageScoped ? (
            <Link href="/" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>
              <Home className="size-4" aria-hidden="true" />
              Ana sayfaya dön
            </Link>
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Sorun devam ederse birkaç dakika sonra tekrar dene. Hesabın açık kalır.
        </p>
      </div>
    </section>
  );
}