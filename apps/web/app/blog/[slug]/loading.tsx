import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

/**
 * Blog yazısı iskeleti.
 *
 * Okuma sayfası dar sütunda açılır (max-w-2xl); iskelet de aynı sütunda durur ki
 * yazı gelince metin yatay olarak sıçramasın.
 */
export default function BlogPostLoading() {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-5">
      <span className="sr-only">Yazı yükleniyor…</span>

      <Skeleton className="h-4 w-16 rounded-full" />

      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="h-9 w-11/12 rounded-control" />
        <Skeleton className="h-9 w-2/3 rounded-control" />
        <div aria-hidden="true" className="flex flex-wrap gap-2">
          <Skeleton className="h-5 w-24 rounded-md" />
          <Skeleton className="h-5 w-20 rounded-md" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
        <Skeleton className="mt-1 h-4 w-full rounded-full" />
        <Skeleton className="h-4 w-4/5 rounded-full" />
      </div>

      <div aria-hidden="true" className="rounded-surface border border-border bg-card p-5 sm:p-7">
        <SkeletonText lines={4} />
        <Skeleton className="mt-4 h-4 w-full rounded-full" />
        <SkeletonText lines={5} className="mt-4" />
      </div>

      <div aria-hidden="true" className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
    </div>
  );
}
