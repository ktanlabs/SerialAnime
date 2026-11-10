import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <Skeleton className="h-16 w-full rounded-[var(--radius-card)]" />
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-9 w-full rounded-full" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
