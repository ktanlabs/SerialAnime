import { RailSkeleton } from "@/components/ui/skeleton";

/**
 * Ana sayfa iskeleti.
 *
 * Blok yükseklikleri gerçek düzenle aynı: iki kolonlu vitrin + üç raf.
 * Böylece içerik geldiğinde kayma (CLS) olmuyor.
 */
export default function HomeLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="page-frame flex flex-col gap-8 py-6 sm:gap-10 sm:py-10"
    >
      <span className="sr-only">Ana sayfa yükleniyor…</span>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:items-center lg:gap-12">
        <div className="order-2 flex flex-col gap-3 lg:order-1">
          <div className="skeleton h-4 w-28" />
          <div className="skeleton h-12 w-full max-w-md" />
          <div className="skeleton h-4 w-56" />
          <div className="skeleton h-16 w-full max-w-lg" />
          <div className="mt-3 flex gap-2">
            <div className="skeleton h-11 w-32 rounded-control" />
            <div className="skeleton h-11 w-32 rounded-control" />
          </div>
        </div>
        <div className="skeleton order-1 aspect-[16/10] w-full rounded-surface sm:aspect-[16/9] lg:order-2 lg:aspect-[4/3]" />
      </div>

      {Array.from({ length: 3 }, (_, index) => (
        <section key={index} aria-hidden="true" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="skeleton h-3 w-16 rounded-full" />
              <div className="skeleton h-5 w-40 rounded-md" />
            </div>
            <div className="skeleton h-3 w-14 rounded-full" />
          </div>
          <RailSkeleton />
        </section>
      ))}
    </div>
  );
}
