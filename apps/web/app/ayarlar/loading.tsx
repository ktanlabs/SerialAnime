import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-9 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      {[0, 1, 2].map((card) => (
        <div key={card} className="rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3 border-b border-line pb-3.5">
            <Skeleton className="size-9 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-2/3 rounded-xl" />
          </div>
        </div>
      ))}
    </PageSkeleton>
  );
}
