import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { WrappedExperience } from "@/components/wrapped/WrappedExperience";
import { Badge } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Wrapped", robots: { index: false, follow: false } };

/**
 * Wrapped yalnızca ayın son 7 gününde açıktır ve o anki ayı özetler. Pencere kapalıyken
 * geri sayım gösterilir; özet sunucuda hesaplanmadığı için veri de istemciye gitmez.
 */
export default function WrappedPage() {
  return (
    <div className="flex flex-col gap-5 py-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Aylık özet
          </p>
          <h1 className="mt-0.5 font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[2.4rem]">
            Wrapped
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted sm:text-[0.95rem]">
            Ayın son haftasında açılan, izleme alışkanlıklarını anlatan kısa bir sunum.
          </p>
        </div>
        <Badge tone="accent">Her ayın son 7 günü</Badge>
      </header>

      <WrappedExperience />
    </div>
  );
}
