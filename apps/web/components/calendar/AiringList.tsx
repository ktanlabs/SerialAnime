import Image from "next/image";
import Link from "next/link";
import type { AiringEntry } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";

interface AiringListProps {
  entries: readonly AiringEntry[];
  emptyText: string;
}

/** Yayın satırları: saat sabit kolonda, başlık ve bölüm ortada. Masaüstünde iki kolon. */
export function AiringList({ entries, emptyText }: AiringListProps) {
  if (entries.length === 0) {
    return (
      <p className="rounded-[var(--radius-card)] border border-dashed border-line px-4 py-10 text-center text-sm text-muted-foreground">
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
            className="press group flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2 pr-3 hover:border-line-strong"
          >
            <span className="w-11 shrink-0 text-center text-[0.8rem] font-semibold tabular-nums text-accent">
              <LocalTime iso={entry.airingAt} />
            </span>
            <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[0.375rem] bg-surface-2">
              {entry.coverUrl ? (
                <Image src={entry.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-medium leading-snug transition-colors group-hover:text-accent">
                {entry.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{entry.episode}. bölüm</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
