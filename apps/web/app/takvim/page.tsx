import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarOff, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { AiringCalendar } from "@/components/calendar/AiringCalendar";
import { LocalTime } from "@/components/calendar/LocalTime";
import { ButtonLink, Callout, Page, PageHeader } from "@/components/ui/kit";
import { listAiringBetween } from "@/lib/catalog/catalog";
import { getSessionUser } from "@/lib/auth/viewer";
import { listLibraryAnimeIds } from "@/lib/library/library";

export const metadata: Metadata = {
  title: "Yayın Takvimi",
  description: "Bu hafta yayınlanacak anime bölümleri, kendi saat diliminde.",
};

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 3600 * 1000;
const WEEK_MS = 7 * DAY_MS;
/** Gezinme sınırı: ±8 hafta. Sınır dışı bağlantı basılmaz, adresteki değer de kırpılır. */
const MAX_WEEK_OFFSET = 8;

interface PageProps {
  searchParams: Promise<{ benim?: string; hafta?: string }>;
}

function parseWeekOffset(raw: string | undefined): number {
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(-MAX_WEEK_OFFSET, Math.min(MAX_WEEK_OFFSET, parsed));
}

function weekLabel(offset: number): string {
  if (offset === 0) return "Bu hafta";
  if (offset === -1) return "Geçen hafta";
  if (offset === 1) return "Gelecek hafta";
  return offset < 0 ? `${-offset} hafta önce` : `${offset} hafta sonra`;
}

function weekHref(offset: number, onlyMine: boolean): string {
  const params = new URLSearchParams();
  if (onlyMine) params.set("benim", "1");
  if (offset !== 0) params.set("hafta", String(offset));
  const query = params.toString();
  return query ? `/takvim?${query}` : "/takvim";
}

export default async function CalendarPage({ searchParams }: PageProps) {
  const { benim, hafta } = await searchParams;
  const user = await getSessionUser();
  const viewer = user?.viewer ?? null;
  const onlyMine = benim === "1" && Boolean(user);
  const weekOffset = parseWeekOffset(hafta);
  const now = new Date();
  const anchor = new Date(now.getTime() + weekOffset * WEEK_MS);

  let entries: Awaited<ReturnType<typeof listAiringBetween>> = [];
  let failed = false;
  try {
    // Saat dilimi kaymalarını karşılamak için pencere iki yandan geniş tutulur:
    // çapa gününden bir gün önce başlar, yedi günlük haftanın sonunu fazlasıyla kapsar.
    entries = await listAiringBetween(
      viewer,
      new Date(anchor.getTime() - DAY_MS),
      new Date(anchor.getTime() + 8 * DAY_MS),
    );
  } catch {
    failed = true;
  }

  // Kütüphane kesişimi süzgeçten bağımsız hesaplanır: "bugün kütüphanemden kaç bölüm var?"
  const libraryIds = user ? new Set(await listLibraryAnimeIds(user.id).catch(() => [])) : new Set<number>();
  if (onlyMine && user) {
    entries = entries.filter((entry) => libraryIds.has(entry.animeId));
  }

  const upcoming = entries
    .filter((entry) => Date.parse(entry.airingAt) > now.getTime())
    .sort((a, b) => Date.parse(a.airingAt) - Date.parse(b.airingAt));
  const next = upcoming[0];
  const weekAheadCount = upcoming.filter(
    (entry) => Date.parse(entry.airingAt) <= now.getTime() + WEEK_MS,
  ).length;
  const todayEntries = entries.filter((entry) => new Date(entry.airingAt).toDateString() === now.toDateString());
  const todayCount = todayEntries.length;
  const todayMine = user ? todayEntries.filter((entry) => libraryIds.has(entry.animeId)).length : 0;
  const emptyText = onlyMine
    ? weekOffset === 0
      ? "Kütüphanendeki animelerin önümüzdeki günlerde yayını yok. Tüm yayınlara geçebilirsin."
      : "Kütüphanendeki animelerin bu hafta yayını yok."
    : weekOffset === 0
      ? "Bu pencerede kayıtlı yayın yok. Katalogda yayın tarihi girildikçe takvim dolar."
      : "Bu hafta için kayıtlı yayın yok. Başka bir haftaya geçebilirsin.";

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

      {user ? (
        <div className="rail gap-2" aria-label="Takvim süzgeci">
          {[
            { href: "/takvim", label: "Tüm yayınlar", active: !onlyMine },
            { href: "/takvim?benim=1", label: "Kütüphanemde", active: onlyMine },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className="chip"
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}

      {weekOffset === 0 && !failed ? (
        <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-surface border bg-card p-3.5 shadow-surface">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              Önümüzdeki 7 gün
            </dt>
            <dd className="text-xl font-semibold tabular-nums">{weekAheadCount}</dd>
            <dd className="text-xs text-muted-foreground">kayıtlı yayın</dd>
          </div>
          <div className="flex flex-col gap-1 rounded-surface border bg-card p-3.5 shadow-surface">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" aria-hidden="true" />
              Bugün
            </dt>
            <dd className="text-xl font-semibold tabular-nums">{todayCount}</dd>
            <dd className="text-xs text-muted-foreground">bölüm yayınlanıyor</dd>
          </div>
          {user ? (
            <div className="flex flex-col gap-1 rounded-surface border bg-card p-3.5 shadow-surface">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock3 className="size-3.5" aria-hidden="true" />
                Kütüphanemden
              </dt>
              <dd className="text-xl font-semibold tabular-nums">{todayMine}</dd>
              <dd className="text-xs text-muted-foreground">bugünkü bölüm senin listende</dd>
            </div>
          ) : null}
          <div className="col-span-2 flex flex-col gap-1 rounded-surface border bg-card p-3.5 shadow-surface lg:col-span-1">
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
            <p className="kicker">Hafta</p>
            <h2 className="mt-0.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">Gün gün yayınlar</h2>
          </div>
          <p className="hidden text-xs text-muted-foreground sm:block">Bir güne dokun, o günün bölümlerini gör.</p>
        </div>

        <nav
          aria-label="Hafta gezinme"
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 rounded-control border bg-card p-1"
        >
          {weekOffset > -MAX_WEEK_OFFSET ? (
            <Link
              href={weekHref(weekOffset - 1, onlyMine)}
              rel="prev"
              className="press flex items-center gap-1 justify-self-start rounded-surface px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Önceki hafta</span>
              <span className="sr-only sm:hidden">Önceki hafta</span>
            </Link>
          ) : (
            <span className="h-9" aria-hidden="true" />
          )}
          <p className="px-1 text-center text-xs font-semibold text-foreground">{weekLabel(weekOffset)}</p>
          {weekOffset < MAX_WEEK_OFFSET ? (
            <Link
              href={weekHref(weekOffset + 1, onlyMine)}
              rel="next"
              className="press flex items-center gap-1 justify-self-end rounded-surface px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <span className="hidden sm:inline">Sonraki hafta</span>
              <span className="sr-only sm:hidden">Sonraki hafta</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className="h-9" aria-hidden="true" />
          )}
        </nav>

        {weekOffset !== 0 ? (
          <Link href={weekHref(0, onlyMine)} className="chip self-start">
            Bu haftaya dön
          </Link>
        ) : null}

        {failed ? (
          <Callout tone="danger" icon={CalendarOff}>
            Takvim şu an yüklenemiyor. Biraz sonra tekrar dene.
          </Callout>
        ) : entries.length === 0 ? (
          <Callout icon={CalendarOff}>{emptyText}</Callout>
        ) : (
          <AiringCalendar entries={entries} nowIso={now.toISOString()} anchorIso={anchor.toISOString()} />
        )}
      </section>
    </Page>
  );
}
