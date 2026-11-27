import { PageSkeleton } from "@/components/ui/skeleton";

/** Liste kartları yüklenirken düzen yer tutar: özet paneli, sıralama çubuğu, kart ızgarası. */
export default function Loading() {
  return (
    <PageSkeleton>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="skeleton h-[4.25rem] w-full rounded-[var(--radius-card)]" />
        <div className="flex gap-1.5">
          <div className="skeleton h-11 w-32 rounded-full" />
          <div className="skeleton h-11 w-24 rounded-full" />
          <div className="skeleton h-11 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
              <div className="skeleton h-24 w-full sm:h-28" />
              <div className="flex flex-col gap-2 px-3.5 pb-3 pt-2.5">
                <div className="skeleton h-3.5 w-3/5 rounded-full" />
                <div className="skeleton h-3 w-4/5 rounded-full" />
                <div className="skeleton h-3 w-1/3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageSkeleton>
  );
}
