import { PageSkeleton, RowListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="skeleton h-14 w-full rounded-[var(--radius-card)]" />
      <RowListSkeleton count={5} />
    </PageSkeleton>
  );
}
