import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ContentViewer } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";
import { listAiringBetween } from "@/lib/catalog/catalog";
import { listLibraryAnimeIds } from "@/lib/library/library";
import { LocalTime } from "@/components/calendar/LocalTime";

const SITE_TIME_ZONE = "Europe/Istanbul";
const HOUR_MS = 3600 * 1000;
const PAST_MS = 6 * HOUR_MS;
const AHEAD_MS = 18 * HOUR_MS;

/**
 * "Bugün" yayın akışı — fotoğraftaki zaman çizelgesi düzeni.
 *
 * Gün başlığı ve iki süzgeç çipi tek satırdadır. Bölümler saat sırasıyla iner;
 * şimdiki an, listenin arasına ince bir vurgu çizgisiyle girer. Saat her zaman
 * okuyucunun kendi diliminde yazılır, böylece çizelge kaymaz.
 */
export async function TodaySchedule({
  viewer,
  userId,
}: {
  viewer: ContentViewer | null;
  userId: string | null;
}) {
  const now = new Date();
  const entries = await listAiringBetween(
    viewer,
    new Date(now.getTime() - PAST_MS),
    new Date(now.getTime() + AHEAD_MS),
    40,
  ).catch(() => []);
  const libraryIds = userId
    ? new Set(await listLibraryAnimeIds(userId).catch(() => []))
    : new Set<number>();

  const rows = entries
    .slice()
    .sort((left, right) => Date.parse(left.airingAt) - Date.parse(right.airingAt))
    .slice(0, 14);

  const dayLabel = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    timeZone: SITE_TIME_ZONE,
  }).format(now);
  const nowLabel = new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SITE_TIME_ZONE,
  }).format(now);

  return (
    <section aria-label="Bugünün yayın akışı" className="flex min-w-0 flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-baseline gap-2">
          <span className="screen-head">Bugün</span>
          <span className="truncate text-sm font-medium text-muted-foreground">{dayLabel}</span>
        </h2>
        <nav aria-label="Yayın süzgeci" className="flex shrink-0 items-center gap-1.5">
          <span className="chip" aria-current="page">
            Hepsi
          </span>
          {userId ? (
            <Link href="/takvim?benim=1" className="chip">
              Kütüphanem
            </Link>
          ) : null}
        </nav>
      </header>

      {rows.length === 0 ? (
        <p className="rounded-surface border border-dashed bg-card p-4 text-sm text-muted-foreground">
          Bugün kayıtlı yayın yok. Takvim, katalogda yayın tarihi girdikçe dolar.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((entry, index) => {
            const airingAt = Date.parse(entry.airingAt);
            const isPast = airingAt < now.getTime();
            const showNow = !isPast && (index === 0 || Date.parse(rows[index - 1]!.airingAt) < now.getTime());
            return (
              <li key={`${entry.animeId}-${entry.episode}`} className="min-w-0">
                {showNow ? (
                  <p className="mb-2 flex items-center gap-2 text-[0.6875rem] font-semibold text-primary">
                    <span className="h-px flex-1 bg-primary/30" aria-hidden="true" />
                    Şimdi {nowLabel}
                    <span className="h-px flex-1 bg-primary/30" aria-hidden="true" />
                  </p>
                ) : null}

                <Link
                  href={`/anime/${entry.slug}`}
                  className={cn(
                    "press flex items-center gap-3 rounded-surface border bg-card p-2.5 transition-colors hover:bg-accent",
                    isPast && "opacity-60",
                  )}
                >
                  <span className="w-9 shrink-0 text-center text-[0.8125rem] font-bold tabular-nums text-primary">
                    <LocalTime iso={entry.airingAt} />
                  </span>

                  <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                    {entry.coverUrl ? (
                      <Image src={entry.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[0.875rem] font-semibold leading-snug">
                      {entry.title}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[0.7rem] text-muted-foreground">
                      {entry.episode}. Bölüm
                      {libraryIds.has(entry.animeId) ? (
                        <span className="inline-flex items-center rounded-full bg-primary/12 px-1.5 py-px text-[0.6rem] font-semibold text-primary">
                          Listende
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      <Link
        href="/takvim"
        className="press inline-flex w-fit items-center gap-1 rounded-control px-1 text-sm font-semibold text-primary hover:underline"
      >
        Tüm takvim
        <ChevronRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
