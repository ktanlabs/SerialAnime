import { PageSkeleton, RowListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="skeleton h-14 w-full rounded-surface" />
      <RowListSkeleton count={5} />
    </PageSkeleton>
  );
}
