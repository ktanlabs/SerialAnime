import type { Metadata } from "next";
import { BugReportForm } from "@/components/legal/BugReportForm";

export const metadata: Metadata = { title: "Hata Bildir", robots: { index: false, follow: false } };

interface PageProps {
  searchParams: Promise<{ sayfa?: string }>;
}

/** `?sayfa=/anime/x` ile geliniyorsa (ör. hata sayfasındaki bağlantı) o yol rapora otomatik eklenir. */
export default async function BugReportPage({ searchParams }: PageProps) {
  const { sayfa } = await searchParams;
  const referrerPath = sayfa && sayfa.startsWith("/") && sayfa.length <= 300 ? sayfa : null;

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Hata Bildir</h1>
      <p className="text-sm text-muted">Karşılaştığın sorunu bize ilet. Giriş yapman gerekmez.</p>
      <BugReportForm referrerPath={referrerPath} />
    </div>
  );
}
