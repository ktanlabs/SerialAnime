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
      <p className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 p-4 text-sm text-muted">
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
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2 pr-3 shadow-sm transition-colors hover:border-line-strong hover:bg-surface-2"
          >
            <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.6rem)] bg-surface-2">
              {entry.coverUrl ? (
                <Image src={entry.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 text-sm font-semibold">{entry.title}</span>
              <span className="text-xs text-muted">{entry.episode}. bölüm</span>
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
