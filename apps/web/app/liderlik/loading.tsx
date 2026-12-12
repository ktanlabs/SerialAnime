import { Skeleton } from "@/components/ui/skeleton";

/**
 * Liderlik tablosu iskeleti.
 *
 * Gerçek düzenle aynı: başlık, dönem düğmeleri ve sıralama satırları. Satırlarda
 * sıra kutusu (daire değil) ve XP sütunu korunur, böylece tablo gelince kaymaz.
 */
export default function LeaderboardLoading() {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="mx-auto flex w-full max-w-5xl flex-col gap-5 py-5 sm:gap-6 sm:py-7">
      <span className="sr-only">Liderlik tablosu yükleniyor…</span>

      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-16 rounded-full" />
        <Skeleton className="h-8 w-40 rounded-control" />
        <Skeleton className="h-3 w-64 max-w-full rounded-full" />
      </div>

      <div aria-hidden="true" className="flex gap-1.5">
        <Skeleton className="h-9 w-24 rounded-control" />
        <Skeleton className="h-9 w-28 rounded-control" />
      </div>

      <div aria-hidden="true" className="flex flex-col divide-y divide-border overflow-hidden rounded-surface border border-border bg-card">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton className="size-8 shrink-0 rounded-control" />
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-2/5 rounded-full" />
              <Skeleton className="h-3 w-1/4 rounded-full" />
            </div>
            <Skeleton className="h-3 w-10 shrink-0 rounded-full" />
          </div>
        ))}
      </div>

      <Skeleton className="h-3 w-72 max-w-full rounded-full" />
    </div>
  );
}
