import { PageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-4">
            <div className="skeleton h-3 w-24 rounded-full" />
            <div className="skeleton h-10 w-full rounded-[var(--radius-field)]" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
