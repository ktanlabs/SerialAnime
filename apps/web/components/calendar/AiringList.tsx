import Image from "next/image";
import Link from "next/link";
import type { AiringEntry } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";
import { cn } from "@/lib/core/cn";

interface AiringListProps {
  entries: readonly AiringEntry[];
  emptyText: string;
  /** Hafta görünümünde yedi boş kutu gürültü yapar; orada tek satır yeterli. */
  emptyVariant?: "block" | "line";
  /** Verilirse yayını geçmiş satırlar soluk gösterilir ve "yayınlandı" diye işaretlenir. */
  nowIso?: string;
}

/** Yayın satırları: saat sabit kolonda, başlık ve bölüm ortada. Masaüstünde iki kolon. */
export function AiringList({ entries, emptyText, emptyVariant = "block", nowIso }: AiringListProps) {
  if (entries.length === 0) {
    if (emptyVariant === "line") {
      return <p className="px-1 py-1.5 text-xs text-muted-foreground">{emptyText}</p>;
    }
    return (
      <p className="rounded-surface border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }

  const nowMs = nowIso ? Date.parse(nowIso) : null;

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {entries.map((entry) => {
        const aired = nowMs !== null && Date.parse(entry.airingAt) <= nowMs;
        return (
          <li key={`${entry.animeId}-${entry.episode}`}>
            <Link
              href={`/anime/${entry.slug}`}
              className="press group flex items-center gap-3 rounded-surface border border-border bg-card p-2 pr-3 hover:border-input"
            >
              <span
                className={cn(
                  "w-11 shrink-0 text-center text-[0.8rem] font-semibold tabular-nums",
                  aired ? "text-muted-foreground" : "text-primary",
                )}
              >
                <LocalTime iso={entry.airingAt} />
              </span>
              <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[0.375rem] bg-muted">
                {entry.coverUrl ? (
                  <Image src={entry.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "line-clamp-2 text-sm font-medium leading-snug transition-colors group-hover:text-primary",
                    aired && "text-muted-foreground",
                  )}
                >
                  {entry.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                  <span>{entry.episode}. bölüm</span>
                  {aired ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-px text-[0.65rem] font-medium">
                      <span className="size-1 rounded-full bg-current" aria-hidden="true" />
                      yayınlandı
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
