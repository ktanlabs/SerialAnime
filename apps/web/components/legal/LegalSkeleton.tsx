import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Yasal metin iskeleti: başlık, sekme şeridi, içindekiler ve paragraf blokları. */
export function LegalSkeleton() {
  return (
    <PageSkeleton title>
      <div className="flex flex-col gap-5">
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-10 w-28 shrink-0 rounded-full" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-[16rem_1fr] lg:gap-10">
            <div className="hidden flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface-2/60 p-4 lg:flex">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-3" />
              ))}
            </div>
            <div className="flex max-w-[68ch] flex-col gap-5">
              <Skeleton className="h-24 w-full rounded-[var(--radius-card)]" />
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex flex-col gap-2 border-t border-line pt-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              ))}
            </div>
          </div>
      </div>
    </PageSkeleton>
  );
}
