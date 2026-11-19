"use client";

import { useState } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";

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
 * Sade tutulur: açık mavi zemin, hafif degrade bulutlar, marka, başlık, kısa mesaj ve iki eylem
 * (yenile / ana sayfaya dön). Navbar, alt çubuk, duyurular ve tüm etkileşimli arayüz AppShell
 * tarafından gizlenir. Yönetici girişi bağlantısı bilinçli olarak yok: bakım ekranı yönetim
 * giriş kapısı değil, ziyaretçiye durumu anlatan sade bir duraktır. Yönetim oturumu `/giris`
 * adresinden açılır.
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
      className="maintenance-sky relative isolate w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-sky-200/70 px-5 pb-6 pt-10 text-center shadow-[0_24px_70px_-40px_rgba(14,116,144,0.45)] sm:px-8 sm:pt-12 dark:border-sky-900/60"
    >
      {/* Yalnızca hafif degrade bulutlar: süs değil, sahnenin sakin nefesi. */}
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--far" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--mid" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--near" />

      <div className="relative flex flex-col items-center gap-5">
        <BrandLockup />

        <div className="flex flex-col items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/70 bg-white/75 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-sky-800 backdrop-blur dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-sky-500/70" />
              <span className="relative size-1.5 rounded-full bg-sky-600" />
            </span>
            Bakım modu
          </span>

          <h1 className="text-balance text-2xl font-extrabold tracking-[-0.03em] text-slate-900 sm:text-[2rem] dark:text-slate-50">
            {title}
          </h1>

          <p className="max-w-sm text-pretty text-sm leading-relaxed text-slate-700 sm:text-[0.95rem] dark:text-slate-300">
            {message?.trim() ||
              "Yayını bir süreliğine durdurduk. Kısa bir çalışmanın ardından kaldığımız yerden devam edeceğiz."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:max-w-xs">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm hover:bg-sky-800 disabled:opacity-70"
          >
            <RefreshCw className={refreshing ? "size-4 animate-spin" : "size-4"} aria-hidden="true" />
            {refreshing ? "Yenileniyor…" : "Sayfayı yenile"}
          </button>

          {pageScoped ? (
            <Link
              href="/"
              className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-sky-300/80 bg-white/70 px-5 text-sm font-semibold text-sky-900 backdrop-blur hover:bg-white dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-100 dark:hover:bg-sky-950/50"
            >
              <Home className="size-4" aria-hidden="true" />
              Ana sayfaya dön
            </Link>
          ) : null}
        </div>

        <p className="max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Hesabın, listelerin ve izleme geçmişin olduğu gibi korunur.
        </p>
      </div>
    </section>
  );
}
