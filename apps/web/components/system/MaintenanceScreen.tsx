"use client";

import { useState } from "react";
import { CloudSun, RefreshCw, Sparkles } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
}

/** Derleme künyesi istemci paketine gömülür (next.config `env`). */
const BUILD_ID = (process.env.NEXT_PUBLIC_BUILD_ID ?? "dev").slice(0, 7);
const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? "";

function formatBuildTime(iso: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("tr-TR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/**
 * Bakım modunda gösterilen tek ekran.
 *
 * Navbar, alt çubuk, duyurular ve tüm etkileşimli arayüz AppShell tarafından gizlenir;
 * burada açık mavi gökyüzü, süzülen bulutlar, marka ve bakım mesajı kalır. Sayfa canlı
 * hissettirsin diye:
 *  - bulutlar yavaşça sürüklenir,
 *  - ilerleme çubuğu sürekli akar,
 *  - "sayfayı yenile" düğmesi ve sürüm/derleme künyesi altta durur.
 *
 * Yönetici girişi bağlantısı bilinçli olarak yok: bakım ekranı yönetim giriş kapısı değil,
 * ziyaretçiye durumu anlatan sade bir duraktır. Yönetim oturumu `/giris` adresinden açılır.
 */
export function MaintenanceScreen({ title = "Kısa bir ara", message }: MaintenanceScreenProps) {
  const [refreshing, setRefreshing] = useState(false);
  const buildTime = formatBuildTime(BUILD_TIME);

  function refresh() {
    setRefreshing(true);
    // Kısa bir bekleme: düğme anında kaybolmasın, basıldığı görülsün.
    window.setTimeout(() => window.location.reload(), 350);
  }

  return (
    <section
      aria-label="Bakım modu"
      className="maintenance-sky relative isolate w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-sky-200/70 px-5 pb-5 pt-10 text-center shadow-[0_24px_70px_-40px_rgba(14,116,144,0.55)] sm:px-8 sm:pt-14"
    >
      {/* Gökyüzü: güneş ışığı + sürüklenen bulut katmanları (yalnızca CSS). */}
      <span aria-hidden="true" className="maintenance-sun" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--far" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--mid" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--near" />
      <span aria-hidden="true" className="maintenance-cloud maintenance-cloud--small" />

      <div className="relative flex flex-col items-center gap-6">
        <BrandLockup className="maintenance-float" />

        <div className="flex flex-col items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/70 bg-white/75 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-sky-800 backdrop-blur">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-sky-500/70" />
              <span className="relative size-1.5 rounded-full bg-sky-600" />
            </span>
            Bakım modu
          </span>

          <h1 className="text-balance text-2xl font-extrabold tracking-[-0.03em] text-slate-900 sm:text-[2rem]">{title}</h1>

          <p className="max-w-sm text-pretty text-sm leading-relaxed text-slate-700 sm:text-[0.95rem]">
            {message?.trim() ||
              "Yayını bir süreliğine durdurduk. Kısa bir çalışmanın ardından kaldığımız yerden devam edeceğiz."}
          </p>
        </div>

        {/* Sürekli akan ilerleme: bakımın "devam ediyor" olduğunu gösterir. */}
        <div className="w-full max-w-xs">
          <div className="flex items-center justify-between gap-2 text-[0.7rem] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-sky-600" aria-hidden="true" />
              Yayın yeniden hazırlanıyor
            </span>
            <span className="inline-flex gap-0.5" aria-hidden="true">
              <span className="maintenance-dot" />
              <span className="maintenance-dot" style={{ animationDelay: "160ms" }} />
              <span className="maintenance-dot" style={{ animationDelay: "320ms" }} />
            </span>
          </div>
          <div
            className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-white/70 ring-1 ring-inset ring-sky-200"
            role="progressbar"
            aria-label="Bakım ilerlemesi"
          >
            <span className="maintenance-progress-bar" aria-hidden="true" />
          </div>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="press inline-flex h-11 items-center gap-2 rounded-full bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm hover:bg-sky-800 disabled:opacity-70"
        >
          <RefreshCw className={refreshing ? "size-4 animate-spin" : "size-4"} aria-hidden="true" />
          {refreshing ? "Yenileniyor…" : "Sayfayı yenile"}
        </button>

        <p className="max-w-xs text-xs leading-relaxed text-slate-600">
          Bu süre boyunca hesabın, listelerin ve izleme geçmişin olduğu gibi korunur.
        </p>

        {/* Alt künye: sürüm ve derleme bilgisi; destek için tek bakışta. */}
        <footer className="mt-1 w-full border-t border-sky-200/80 pt-3 text-[0.66rem] font-medium text-slate-500">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <CloudSun className="size-3.5 text-sky-600" aria-hidden="true" />
              SerialAnime
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">derleme {BUILD_ID}</span>
            {buildTime ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{buildTime}</span>
              </>
            ) : null}
          </div>
          <p className="mt-1 text-slate-500/90">Bakım tamamlandığında sayfayı yenilemen yeterli.</p>
        </footer>
      </div>
    </section>
  );
}
