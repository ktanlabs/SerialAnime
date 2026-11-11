import Image from "next/image";
import Link from "next/link";
import type { AiringEntry } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";

interface AiringListProps {
  entries: readonly AiringEntry[];
  emptyText: string;
}

/** Yayın kartları: kapak, başlık, bölüm ve yerel saat. Masaüstünde iki kolon. */
export function AiringList({ entries, emptyText }: AiringListProps) {
  if (entries.length === 0) {
    return (
      <p className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 px-4 py-8 text-center text-sm text-muted">
        {emptyText}
      </p>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {entries.map((entry) => (
        <li key={`${entry.animeId}-${entry.episode}`}>
          <Link
            href={`/anime/${entry.slug}`}
            className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2 pr-3 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft/30"
          >
            <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line">
              {entry.coverUrl ? (
                <Image src={entry.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-accent">{entry.title}</span>
              <span className="mt-0.5 inline-flex items-center rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-semibold text-muted">
                {entry.episode}. bölüm
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 font-display text-sm font-bold tabular-nums text-accent">
              <LocalTime iso={entry.airingAt} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
