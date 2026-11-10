import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { AiringCalendar } from "@/components/calendar/AiringCalendar";
import { EmptyState, PageHeader } from "@/components/ui/kit";
import { listAiringBetween } from "@/lib/catalog/catalog";
import { getViewer } from "@/lib/auth/viewer";

export const metadata: Metadata = {
  title: "Yayın Takvimi",
  description: "Bu hafta yayınlanacak anime bölümleri, kendi saat diliminde.",
};

export const dynamic = "force-dynamic";

const HOUR = 3600 * 1000;

export default async function CalendarPage() {
  const viewer = await getViewer();
  const now = new Date();

  let entries: Awaited<ReturnType<typeof listAiringBetween>> = [];
  let failed = false;
  try {
    // Saat dilimi kaymalarını karşılamak için pencere iki yandan biraz geniş tutulur.
    entries = await listAiringBetween(viewer, new Date(now.getTime() - 6 * HOUR), new Date(now.getTime() + 8 * 24 * HOUR));
  } catch {
    failed = true;
  }

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Yayın akışı"
        title="Yayın Takvimi"
        description="Saatler bulunduğun saat dilimine göre gösterilir."
      />
      {failed ? (
        <EmptyState icon={CalendarClock} title="Takvim yüklenemiyor" description="Biraz sonra tekrar dene." />
      ) : (
        <AiringCalendar entries={entries} nowIso={now.toISOString()} />
      )}
    </div>
  );
}
