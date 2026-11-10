import { PageSkeleton, PosterGridSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <Skeleton className="h-3 w-48" />
      <PosterGridSkeleton count={8} />
    </PageSkeleton>
  );
}
