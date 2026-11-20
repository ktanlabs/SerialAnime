import type { Metadata } from "next";
import { CalendarClock, CalendarOff, Clock3 } from "lucide-react";
import { AiringCalendar } from "@/components/calendar/AiringCalendar";
import { LocalTime } from "@/components/calendar/LocalTime";
import { ButtonLink, Callout, Page, PageHeader } from "@/components/ui/kit";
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

  const upcoming = entries
    .filter((entry) => new Date(entry.airingAt).getTime() > now.getTime())
    .sort((a, b) => new Date(a.airingAt).getTime() - new Date(b.airingAt).getTime());
  const next = upcoming[0];
  const todayCount = entries.filter(
    (entry) => new Date(entry.airingAt).toDateString() === now.toDateString(),
  ).length;

  return (
    <Page width="wide" className="gap-6 sm:gap-7">
      <PageHeader
        eyebrow="Yayın akışı"
        title="Yayın takvimi"
        description="Önümüzdeki günlerin bölümleri — saatler bulunduğun dilime göre."
        actions={
          <ButtonLink href="/anime?sirala=newest" variant="secondary" size="sm">
            Yeni eklenenler
          </ButtonLink>
        }
      />

      {!failed ? (
        <dl className="hairline-grid grid-cols-1 sm:grid-cols-3">
          <div className="flex flex-col gap-1 p-4">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              Bu hafta
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">{entries.length}</dd>
            <dd className="text-xs text-muted-foreground">kayıtlı yayın</dd>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" aria-hidden="true" />
              Bugün
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">{todayCount}</dd>
            <dd className="text-xs text-muted-foreground">bölüm yayınlanıyor</dd>
          </div>
          <div className="flex flex-col gap-1 p-4">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" aria-hidden="true" />
              Sıradaki
            </dt>
            {next ? (
              <>
                <dd className="truncate text-sm font-semibold">{next.title}</dd>
                <dd className="text-xs text-muted-foreground">
                  {next.episode}. bölüm · <LocalTime iso={next.airingAt} mode="datetime" />
                </dd>
              </>
            ) : (
              <dd className="text-sm text-muted-foreground">Yaklaşan yayın yok.</dd>
            )}
          </div>
        </dl>
      ) : null}

      <section aria-label="Gün gün yayınlar" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Hafta</p>
            <h2 className="mt-0.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">Gün gün yayınlar</h2>
          </div>
          <p className="hidden text-xs text-muted-foreground sm:block">Bir güne dokun, o günün bölümlerini gör.</p>
        </div>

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
      </section>
    </Page>
  );
}
