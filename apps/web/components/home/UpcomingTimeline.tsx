import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarOff } from "lucide-react";
import type { AiringEntry } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";

/**
 * Önümüzdeki 24 saatin yayınları: saat rayı üzerinde tek sütun.
 * Saat solda sabit sütunda durur, böylece gün içinde ne zaman ne var sorusu tek bakışta okunur.
 */
export function UpcomingTimeline({ entries }: { entries: readonly AiringEntry[] }) {
  return (
    <section aria-label="Önümüzdeki 24 saatte yayınlanacak bölümler">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Sıradaki bölümler</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Önümüzdeki 24 saat · saatler sana göre</p>
        </div>
        <Link
          href="/takvim"
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-1 text-sm font-semibold text-accent"
        >
          Takvim
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {entries.length === 0 ? (
        <div className="mt-3 flex items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 p-4 text-sm text-muted-foreground">
          <CalendarOff className="size-4 shrink-0" aria-hidden="true" />
          Bugün kayıtlı yayın yok. Katalogda yayın tarihi girildikçe burası dolar.
        </div>
      ) : (
        <ol className="mt-3 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          {entries.map((entry, index) => (
            <li key={`${entry.animeId}-${entry.episode}`} className={index === 0 ? "" : "border-t border-line"}>
              <Link
                href={`/anime/${entry.slug}`}
                className="group grid grid-cols-[3.4rem_minmax(0,1fr)] items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2/60 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-4 sm:px-4"
              >
                <span className="font-display text-base font-bold tabular-nums text-accent sm:text-lg">
                  <LocalTime iso={entry.airingAt} />
                </span>

                <span className="flex min-w-0 items-center gap-3">
                  <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.6rem)] bg-surface-2 ring-1 ring-line">
                    {entry.coverUrl ? (
                      <Image src={entry.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm font-semibold group-hover:text-accent sm:line-clamp-2">
                      {entry.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{entry.episode}. bölüm</span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
