import type { Metadata } from "next";
import { AiringCalendar } from "@/components/calendar/AiringCalendar";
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
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Yayın Takvimi</h1>
      <p className="text-sm text-muted">Saatler bulunduğun saat dilimine göre gösterilir.</p>
      {failed ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Takvim şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : (
        <AiringCalendar entries={entries} nowIso={now.toISOString()} />
      )}
    </div>
  );
}
