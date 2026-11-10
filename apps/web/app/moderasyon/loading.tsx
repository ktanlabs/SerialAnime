import { PageSkeleton, RowListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <RowListSkeleton count={6} />
    </PageSkeleton>
  );
}
