import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 py-4" role="status" aria-busy="true">
      <span className="sr-only">Profil yükleniyor…</span>
      <Skeleton className="-mx-4 h-24 w-[calc(100%+2rem)] rounded-none" />
      <div className="-mt-12 px-1">
        <Skeleton className="size-16 rounded-full" />
      </div>
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-3 w-56" />
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-[var(--radius-card)]" />
        ))}
      </div>
      <Skeleton className="mt-2 h-5 w-28" />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-[2/3] rounded-[var(--radius-card)]" />
        ))}
      </div>
    </div>
  );
}
