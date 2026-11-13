import { PageSkeleton, RowListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="skeleton h-40 rounded-[var(--radius-card)]" />
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skeleton h-20 rounded-[var(--radius-card)]" />
        ))}
      </div>
      <RowListSkeleton count={3} />
    </PageSkeleton>
  );
}
