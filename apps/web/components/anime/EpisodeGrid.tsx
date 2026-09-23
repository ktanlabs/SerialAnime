import Link from "next/link";

interface EpisodeGridProps {
  slug: string;
  episodes: number[];
}

/** Bölüm ızgarası. Video kaynağı henüz yok (Faz 9); her bölüm yine de kendi sayfasına ve yorumlarına açılır. */
export function EpisodeGrid({ slug, episodes }: EpisodeGridProps) {
  return (
    <section aria-label="Bölümler">
      <h2 className="font-display text-xl font-semibold">Bölümler</h2>
      {episodes.length === 0 ? (
        <p className="mt-3 rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Bölüm bilgisi henüz eklenmedi.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {episodes.map((episode) => (
            <li key={episode}>
              <Link
                href={`/anime/${slug}/bolum/${episode}`}
                className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface font-semibold tabular-nums hover:border-accent hover:text-accent"
              >
                {episode}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
