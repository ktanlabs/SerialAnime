import Link from "next/link";
import { ListVideo, Play } from "lucide-react";

interface EpisodeGridProps {
  slug: string;
  episodes: number[];
}

/** Bölüm ızgarası: her bölüm kendi sayfasına (oynatıcı + yorumlar) açılır. */
export function EpisodeGrid({ slug, episodes }: EpisodeGridProps) {
  return (
    <section aria-label="Bölümler">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-xl font-bold tracking-tight">Bölümler</h2>
        {episodes.length > 0 ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <ListVideo className="size-3.5" aria-hidden="true" />
            {episodes.length} bölüm
          </p>
        ) : null}
      </div>

      {episodes.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Bölüm bilgisi henüz eklenmedi.
        </p>
      ) : (
        <ul className="stagger mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
          {episodes.map((episode) => (
            <li key={episode}>
              <Link
                href={`/anime/${slug}/bolum/${episode}`}
                aria-label={`${episode}. bölümü izle`}
                className="group relative flex h-12 items-center justify-center rounded-[var(--radius-field)] border border-line bg-surface font-semibold tabular-nums transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
              >
                <span className="transition-opacity group-hover:opacity-0">{episode}</span>
                <Play
                  className="absolute size-3.5 fill-current opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
