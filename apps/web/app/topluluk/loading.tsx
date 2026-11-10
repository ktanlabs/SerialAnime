import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="flex items-start gap-6">
      <span className="sr-only">Akış yükleniyor…</span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="ml-auto size-9 rounded-full" />
        </div>

        <div className="flex gap-3 border-b border-line px-4 py-3 sm:px-5">
          <Skeleton className="size-11 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-2/3" />
            <div className="flex justify-end gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-9 w-20 rounded-full" />
            </div>
          </div>
        </div>

        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex gap-3 border-b border-line px-4 py-3 sm:px-5">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-11/12" />
              <Skeleton className="h-3 w-2/3" />
              <div className="flex gap-8 pt-1">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 w-10" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden w-80 shrink-0 flex-col gap-4 lg:flex">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <Skeleton className="h-4 w-24" />
          <div className="mt-3 space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
        <Skeleton className="h-32 w-full rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}
