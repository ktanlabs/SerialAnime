import type { Metadata } from "next";
import { BugReportForm } from "@/components/legal/BugReportForm";
import { PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Hata Bildir", robots: { index: false, follow: false } };

interface PageProps {
  searchParams: Promise<{ sayfa?: string }>;
}

/** `?sayfa=/anime/x` ile geliniyorsa (ör. hata sayfasındaki bağlantı) o yol rapora otomatik eklenir. */
export default async function BugReportPage({ searchParams }: PageProps) {
  const { sayfa } = await searchParams;
  const referrerPath = sayfa && sayfa.startsWith("/") && sayfa.length <= 300 ? sayfa : null;

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Yardım"
        title="Hata Bildir"
        description="Karşılaştığın sorunu bize ilet. Giriş yapman gerekmez."
      />
      <BugReportForm referrerPath={referrerPath} />
    </div>
  );
}
