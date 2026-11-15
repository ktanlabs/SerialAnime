import { PageSkeleton, RowListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="skeleton h-14 w-full rounded-xl" />
      <RowListSkeleton count={5} />
    </PageSkeleton>
  );
}
