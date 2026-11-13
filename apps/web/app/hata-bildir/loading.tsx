import { PageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="skeleton h-11 w-full rounded-[var(--radius-field)]" />
        <div className="skeleton h-11 w-full rounded-[var(--radius-field)]" />
        <div className="skeleton h-32 w-full rounded-[var(--radius-card)]" />
        <div className="skeleton h-11 w-32 rounded-full" />
      </div>
    </PageSkeleton>
  );
}
