import Link from "next/link";
import type { AnimeCard } from "@/lib/catalog/anime-card";

export function AnimeShareCard({ anime }: { anime: AnimeCard }) {
  return (
    <Link
      href={`/anime/${anime.slug}`}
      className="mt-2 flex gap-3 overflow-hidden rounded-control border border-border/70 bg-background/40 p-2 transition-colors hover:bg-background/70"
    >
      {anime.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={anime.coverUrl} alt="" className="h-20 w-14 shrink-0 rounded object-cover" loading="lazy" />
      ) : null}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{anime.title}</p>
        <p className="text-[0.7rem] text-muted-foreground">
          {anime.episodes ? `${anime.episodes} bölüm` : "Anime"}
          {anime.seasonYear ? ` · ${anime.seasonYear}` : ""}
        </p>
      </div>
    </Link>
  );
}