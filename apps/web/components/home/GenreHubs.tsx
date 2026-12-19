import Link from "next/link";
import { Compass, Flame, Ghost, Heart, Laugh, Rocket, Sparkles, Swords } from "lucide-react";

const GENRE_HUBS = [
  { slug: "Action", label: "Aksiyon", icon: Swords },
  { slug: "Fantasy", label: "Fantastik", icon: Sparkles },
  { slug: "Sci-Fi", label: "Bilim Kurgu", icon: Rocket },
  { slug: "Romance", label: "Romantizm", icon: Heart },
  { slug: "Comedy", label: "Komedi", icon: Laugh },
  { slug: "Mystery", label: "Gizem", icon: Ghost },
  { slug: "Adventure", label: "Macera", icon: Compass },
  { slug: "Drama", label: "Dram", icon: Flame },
] as const;

export function GenreHubs() {
  return (
    <section aria-label="Türlere göre keşfet" className="flex flex-col gap-3">
      <div className="rail gap-2.5 sm:grid sm:grid-cols-4 lg:grid-cols-8">
        {GENRE_HUBS.map((hub) => {
          const Icon = hub.icon;
          return (
            <Link
              key={hub.slug}
              href={`/anime?tur=${encodeURIComponent(hub.slug)}`}
              className="group flex h-16 w-[8.5rem] shrink-0 flex-col items-center justify-center gap-1.5 rounded-surface border border-border/80 bg-card px-3 text-center transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-secondary/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[4.75rem] sm:w-auto"
            >
              <Icon className="size-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
              <span className="truncate text-xs font-semibold tracking-tight text-foreground/90 group-hover:text-foreground sm:text-[0.8125rem]">
                {hub.label}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
