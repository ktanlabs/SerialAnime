import { PageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="flex flex-col gap-3 rounded-surface border border-border bg-card p-5">
        <div className="skeleton h-11 w-full rounded-control" />
        <div className="skeleton h-11 w-full rounded-control" />
        <div className="skeleton h-32 w-full rounded-surface" />
        <div className="skeleton h-11 w-32 rounded-control" />
      </div>
    </PageSkeleton>
  );
}
