import { PageSkeleton } from "@/components/ui/skeleton";

/** Liste sayfası yüklenirken: kapak şeridi, başlık, künye bandı ve öğe satırları. */
export default function Loading() {
  return (
    <PageSkeleton title={false}>
      <div aria-hidden="true" className="flex flex-col gap-5">
        <div className="skeleton h-24 w-full rounded-[var(--radius-card)] sm:h-36" />
        <div className="flex flex-col gap-2">
          <div className="skeleton h-3 w-16 rounded-full" />
          <div className="skeleton h-8 w-52 max-w-full rounded-lg" />
          <div className="skeleton h-3 w-40 rounded-full" />
        </div>
        <div className="skeleton h-[4.5rem] w-full rounded-[var(--radius-card)]" />
        <div className="flex flex-col gap-px overflow-hidden rounded-2xl bg-foreground/6 ring-1 ring-foreground/8">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 bg-background/40 p-2.5">
              <div className="skeleton h-16 w-11 shrink-0 rounded-lg" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="skeleton h-3.5 w-2/5 rounded-full" />
                <div className="skeleton h-3 w-3/5 rounded-full" />
              </div>
              <div className="skeleton size-9 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </PageSkeleton>
  );
}
