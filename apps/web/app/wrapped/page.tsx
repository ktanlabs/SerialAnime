import type { Metadata } from "next";
import { WrappedExperience } from "@/components/wrapped/WrappedExperience";
import { Badge, Page, PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Wrapped", robots: { index: false, follow: false } };

/**
 * Wrapped yalnızca ayın son 7 gününde açıktır ve o anki ayı özetler. Pencere kapalıyken
 * geri sayım gösterilir; özet sunucuda hesaplanmadığı için veri de istemciye gitmez.
 */
export default function WrappedPage() {
  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Aylık özet"
        title="Wrapped"
        description="Ayın son haftasında açılan, izleme alışkanlıklarını anlatan kısa bir sunum."
        actions={<Badge tone="accent">Her ayın son 7 günü</Badge>}
      />

      <WrappedExperience />
    </Page>
  );
}
