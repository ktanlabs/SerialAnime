import type { ReactNode } from "react";
import { cn } from "@/lib/core/cn";

/* ---------------------------------------------------------------------------
   İskeletler: veri beklenirken düzenin yerini tutar (kaydırma sıçraması olmaz).
   Hepsi dekoratiftir: ekran okuyucuya yalnızca sarmalayıcının `aria-busy`
   durumu bildirilir.
   --------------------------------------------------------------------------- */

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("skeleton block", className)} />;
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="skeleton block h-3" style={{ width: index === lines - 1 ? "62%" : "100%" }} />
      ))}
    </span>
  );
}

/** Poster ızgarası: katalog, listeler, arama sonuçları. */
export function PosterGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <div className="skeleton aspect-[2/3] w-full rounded-[var(--radius-card)]" />
          <div className="skeleton h-3 w-4/5 rounded-full" />
          <div className="skeleton h-3 w-1/2 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Yatay raf (ana sayfa bölümleri, devam et rafı). */
export function RailSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="flex gap-3 overflow-hidden">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="w-32 shrink-0 sm:w-36">
          <div className="skeleton aspect-[2/3] w-full rounded-[var(--radius-card)]" />
          <div className="skeleton mt-2 h-3 w-4/5 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Satır listesi: mesajlar, bildirimler, sıralamalar. */
export function RowListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3">
          <div className="skeleton size-11 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="skeleton h-3 w-2/5 rounded-full" />
            <div className="skeleton h-3 w-3/5 rounded-full" />
          </div>
          <div className="skeleton h-3 w-10 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Sayfa iskeleti: başlık + içerik. `children` verilmezse poster ızgarası gösterilir. */
export function PageSkeleton({ title = true, children }: { title?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 py-5" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Yükleniyor…</span>
      {title ? (
        <div className="flex flex-col gap-2">
          <div className="skeleton h-3 w-20 rounded-full" />
          <div className="skeleton h-8 w-48 rounded-lg" />
          <div className="skeleton h-3 w-64 max-w-full rounded-full" />
        </div>
      ) : null}
      {children ?? <PosterGridSkeleton />}
    </div>
  );
}
