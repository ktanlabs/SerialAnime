import Image from "next/image";
import Link from "next/link";
import type { AiringEntry } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";

interface AiringListProps {
  entries: readonly AiringEntry[];
  emptyText: string;
}

/** Yayın satırları: kapak, başlık, bölüm ve yerel saat. */
export function AiringList({ entries, emptyText }: AiringListProps) {
  if (entries.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">{emptyText}</p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => (
        <li key={`${entry.animeId}-${entry.episode}`}>
          <Link
            href={`/anime/${entry.slug}`}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2 pr-4"
          >
            <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
              {entry.coverUrl ? (
                <Image src={entry.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 font-semibold">{entry.title}</span>
              <span className="text-sm text-muted">{entry.episode}. bölüm</span>
            </span>
            <span className="font-display text-lg font-semibold tabular-nums">
              <LocalTime iso={entry.airingAt} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
