import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 py-4" role="status" aria-busy="true">
      <span className="sr-only">Yükleniyor…</span>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="aspect-video w-full rounded-surface" />
      <Skeleton className="h-7 w-2/3" />
      <div className="flex gap-2">
        <Skeleton className="h-11 flex-1 rounded-control" />
        <Skeleton className="h-11 flex-1 rounded-control" />
      </div>
      <Skeleton className="h-4 w-32" />
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-11 rounded-control" />
        ))}
      </div>
    </div>
  );
}
