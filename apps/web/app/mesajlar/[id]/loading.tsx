import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-3 py-4" role="status" aria-busy="true">
      <span className="sr-only">Konuşma yükleniyor…</span>
      <div className="flex items-center gap-2">
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="size-9 rounded-full" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-[var(--radius-card)]" />
      <div className="flex flex-col gap-2 py-2">
        <Skeleton className="ml-auto h-12 w-3/5 rounded-2xl" />
        <Skeleton className="h-16 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
        <Skeleton className="h-12 w-3/5 rounded-2xl" />
      </div>
      <Skeleton className="mt-auto h-14 w-full rounded-[var(--radius-card)]" />
    </div>
  );
}
