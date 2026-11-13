import { PageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="skeleton h-52 rounded-[var(--radius-card)]" />
        <div className="skeleton h-52 rounded-[var(--radius-card)]" />
      </div>
    </PageSkeleton>
  );
}
