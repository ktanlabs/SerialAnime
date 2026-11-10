import { Skeleton } from "@/components/ui/skeleton";

/** Anime detay iskeleti: banner, poster, başlık, eylemler, bölümler. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-5 pb-8" role="status" aria-busy="true">
      <span className="sr-only">Yükleniyor…</span>
      <Skeleton className="-mx-4 h-40 w-[calc(100%+2rem)] rounded-none sm:h-56" />
      <div className="-mt-16 flex items-end gap-4 px-4">
        <Skeleton className="aspect-[2/3] w-28 shrink-0 rounded-[var(--radius-card)] sm:w-36" />
        <Skeleton className="mb-2 h-7 w-24 rounded-full" />
      </div>
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-14 w-full rounded-[var(--radius-card)]" />
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-11 rounded-full" />
          <Skeleton className="h-11 rounded-full" />
        </div>
        <Skeleton className="mt-2 h-5 w-24" />
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-[var(--radius-field)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
