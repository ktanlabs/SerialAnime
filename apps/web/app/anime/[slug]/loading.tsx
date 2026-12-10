import { Skeleton } from "@/components/ui/skeleton";

/**
 * Anime detay iskeleti.
 *
 * Gerçek sayfanın künye başlığıyla aynı ölçülerde: solda afiş, sağda başlık,
 * künye, eylemler; altında bölüm ve yan panel alanı. Yükleme bitince düzen zıplamaz.
 */
export default function Loading() {
  return (
    <div className="page-frame flex flex-col gap-6 py-6 sm:py-10" role="status" aria-busy="true">
      <span className="sr-only">Yükleniyor…</span>

      <div className="grid gap-6 md:grid-cols-[10rem_minmax(0,1fr)] lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-8">
        <Skeleton className="aspect-[2/3] w-36 rounded-surface md:w-full" />
        <div className="flex min-w-0 flex-col gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-4/5 max-w-xl" />
          <Skeleton className="h-3 w-3/5 max-w-md" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-16 rounded-full" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Skeleton className="h-11 w-40 rounded-control" />
            <Skeleton className="h-11 w-28 rounded-control" />
            <Skeleton className="h-11 w-11 rounded-control" />
          </div>
          <Skeleton className="mt-2 h-14 w-full max-w-2xl" />
        </div>
      </div>

      <div className="flex gap-1.5">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[8.5rem] w-full rounded-surface" />
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="flex gap-3">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-48 w-64 shrink-0 rounded-surface" />
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-56 w-full rounded-surface" />
          <Skeleton className="h-40 w-full rounded-surface" />
        </div>
      </div>
    </div>
  );
}
