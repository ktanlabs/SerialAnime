import { PosterGridSkeleton, PageSkeleton } from "@/components/ui/skeleton";

/** Kütüphane ızgarası yüklenirken: özet, çipler ve poster kartları. */
export default function Loading() {
  return (
    <PageSkeleton>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="skeleton h-20 w-full rounded-[var(--radius-card)]" />
        <div className="flex gap-1.5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="skeleton h-11 w-20 shrink-0 rounded-full" />
          ))}
        </div>
        <PosterGridSkeleton count={10} className="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5" />
      </div>
    </PageSkeleton>
  );
}
