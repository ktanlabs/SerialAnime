import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

/**
 * Gönderi dizisi iskeleti.
 *
 * Gerçek sayfa max-w-3xl sütununda açılır: üstte gönderi kartı, altında yanıtlar.
 * Blok yükseklikleri bu düzeni taklit eder.
 */
export default function PostThreadLoading() {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="mx-auto flex w-full max-w-3xl flex-col gap-3 py-5 sm:py-7">
      <span className="sr-only">Gönderi yükleniyor…</span>

      <div aria-hidden="true" className="flex flex-col gap-3 rounded-surface border border-border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-32 rounded-full" />
            <Skeleton className="h-3 w-20 rounded-full" />
          </div>
        </div>
        <SkeletonText lines={3} />
      </div>

      <div className="mt-2 flex flex-col gap-2">
        <Skeleton className="h-3 w-24 rounded-full" />
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} aria-hidden="true" className="flex gap-2.5 rounded-surface border border-border bg-card p-3.5">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-24 rounded-full" />
              <SkeletonText lines={2} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
