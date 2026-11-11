import type { Metadata } from "next";
import { CalendarClock, CalendarOff, Clock3 } from "lucide-react";
import { AiringCalendar } from "@/components/calendar/AiringCalendar";
import { LocalTime } from "@/components/calendar/LocalTime";
import { ButtonLink, Callout, PageHeader, Panel } from "@/components/ui/kit";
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

  const next = entries
    .filter((entry) => new Date(entry.airingAt).getTime() > now.getTime())
    .sort((a, b) => new Date(a.airingAt).getTime() - new Date(b.airingAt).getTime())[0];

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Yayın akışı"
        title="Yayın Takvimi"
        description="Önümüzdeki günlerin bölümleri — saatler bulunduğun dilime göre."
        actions={
          <ButtonLink href="/anime" variant="secondary" size="sm">
            Kataloğa git
          </ButtonLink>
        }
      />

      {!failed ? (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm">
            <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <CalendarClock className="size-3.5 text-accent" aria-hidden="true" />
              Bu hafta
            </dt>
            <dd className="mt-1.5 font-display text-2xl font-bold tabular-nums">{entries.length}</dd>
            <dd className="text-xs text-muted">kayıtlı yayın</dd>
          </div>
          <div className="col-span-2 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:col-span-2">
            <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <Clock3 className="size-3.5 text-accent" aria-hidden="true" />
              Sıradaki bölüm
            </dt>
            {next ? (
              <>
                <dd className="mt-1.5 truncate font-display text-base font-bold">{next.title}</dd>
                <dd className="text-xs text-muted">
                  {next.episode}. bölüm · <LocalTime iso={next.airingAt} mode="datetime" />
                </dd>
              </>
            ) : (
              <dd className="mt-1.5 text-sm text-muted">Yaklaşan yayın yok.</dd>
            )}
          </div>
        </dl>
      ) : null}

      <Panel padded={false} className="overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-display text-base font-bold tracking-tight">Gün gün yayınlar</h2>
          <p className="mt-0.5 text-xs text-muted">Bir güne dokun, o günün bölümlerini gör.</p>
        </div>
        <div className="p-4">
          {failed ? (
            <Callout tone="danger" icon={CalendarOff}>
              Takvim şu an yüklenemiyor. Biraz sonra tekrar dene.
            </Callout>
          ) : entries.length === 0 ? (
            <Callout icon={CalendarOff}>
              Bu pencerede kayıtlı yayın yok. Katalogda yayın tarihi girildikçe takvim dolar.
            </Callout>
          ) : (
            <AiringCalendar entries={entries} nowIso={now.toISOString()} />
          )}
        </div>
      </Panel>
    </div>
  );
}
