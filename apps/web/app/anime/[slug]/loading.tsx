import { Skeleton } from "@/components/ui/skeleton";

/**
 * Anime detay iskeleti.
 *
 * Gerçek sayfanın künye kartıyla aynı ölçülerde: başlık, rozetler, izleme düğmesi,
 * bölüm sekmeleri ve bölüm satırları. Yükleme bitince düzen zıplamaz.
 */
export default function Loading() {
  return (
    <div className="flex flex-col gap-4 pb-24 sm:pb-14" role="status" aria-busy="true">
      <span className="sr-only">Yükleniyor…</span>

      <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:gap-6 sm:p-5">
          <Skeleton className="aspect-[2/3] w-24 shrink-0 self-start rounded-xl sm:w-32 lg:w-36" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex gap-1.5">
              <Skeleton className="h-5 w-16 rounded-md" />
              <Skeleton className="h-5 w-20 rounded-md" />
            </div>
            <Skeleton className="h-8 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Skeleton className="h-11 w-40 rounded-lg" />
              <Skeleton className="h-11 w-24 rounded-lg" />
              <Skeleton className="h-11 w-11 rounded-lg" />
            </div>
          </div>
        </div>
        <div className="flex gap-1 px-2 pb-2">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-20 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
      </div>

      <Skeleton className="h-[8.5rem] w-full rounded-xl" />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex flex-col gap-2 p-3 sm:p-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 rounded-xl border border-border/70 p-2">
                <Skeleton className="h-[3.6rem] w-[6.4rem] shrink-0 rounded-lg sm:h-16 sm:w-28" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hidden flex-col gap-4 lg:flex">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
