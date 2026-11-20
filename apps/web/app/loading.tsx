import { RailSkeleton } from "@/components/ui/skeleton";

/**
 * Ana sayfa iskeleti.
 *
 * Diğer rotaların hepsinde `loading.tsx` vardı; en ağır veri çeken sayfa (hero + raflar)
 * iskeletsizdi ve içerik gelene kadar boş ekran gösteriyordu. Blok yükseklikleri gerçek
 * düzenle aynı: hero + üç raf, böylece içerik geldiğinde kayma (CLS) olmuyor.
 */
export default function HomeLoading() {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="flex flex-col gap-8 py-4 sm:gap-10 sm:py-6">
      <span className="sr-only">Ana sayfa yükleniyor…</span>

      {/* Hero: büyük görsel + başlık + iki eylem */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
        <div className="skeleton aspect-[4/5] w-full sm:aspect-[16/9] lg:aspect-[21/9]" />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-4 sm:gap-3 sm:p-7">
          <div className="skeleton h-3 w-24 rounded-full" />
          <div className="skeleton h-7 w-3/4 max-w-md rounded-lg sm:h-10" />
          <div className="skeleton h-3 w-1/2 max-w-sm rounded-full" />
          <div className="mt-1 flex gap-2">
            <div className="skeleton h-10 w-32 rounded-lg" />
            <div className="skeleton h-10 w-32 rounded-lg" />
          </div>
        </div>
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
