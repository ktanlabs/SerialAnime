import Link from "next/link";
import { ArrowUpRight, type LucideIcon, Drama, Ghost, Heart, Laugh, Rocket, Swords } from "lucide-react";
import { GENRE_LABELS, labelOf } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

/**
 * "Ruh haline göre" koleksiyonlar.
 *
 * Her kutu tek bir duyguya karşılık gelir ve arkasında tek bir tür süzgeci vardır —
 * uydurma bir "editör seçkisi" değil, katalogdaki gerçek türler. Renkler kutunun
 * kimliğidir; metin her zaman beyazdır ve zemin koyu tutulur (AA kontrast).
 */
interface Mood {
  title: string;
  text: string;
  genre: string;
  icon: LucideIcon;
  /** Kutunun düz kimlik rengi (degrade yok). */
  color: string;
  /** Mobilde geniş kutu (2 sütun yerine tam satır). */
  wide?: boolean;
}

const MOODS: Mood[] = [
  {
    title: "Aksiyon gecesi",
    text: "Dövüş, kovalamaca, yüksek gerilim",
    genre: "Action",
    icon: Swords,
    color: "oklch(0.38 0.14 25)",
    wide: true,
  },
  {
    title: "Kahkaha molası",
    text: "Hafif ve keyifli bölümler",
    genre: "Comedy",
    icon: Laugh,
    color: "oklch(0.42 0.1 75)",
  },
  {
    title: "Romantik akşam",
    text: "Kalbinin hızlandığı hikâyeler",
    genre: "Romance",
    icon: Heart,
    color: "oklch(0.4 0.14 350)",
  },
  {
    title: "Başka dünyalar",
    text: "Fantastik evrenler ve macera",
    genre: "Fantasy",
    icon: Rocket,
    color: "oklch(0.38 0.13 285)",
  },
  {
    title: "Gizem & gerilim",
    text: "Sonuna kadar merakta kal",
    genre: "Mystery",
    icon: Ghost,
    color: "oklch(0.32 0.05 250)",
  },
  {
    title: "Sakin ve iyileştirici",
    text: "Yavaş, sıcak, gündelik hayat",
    genre: "Slice of Life",
    icon: Drama,
    color: "oklch(0.36 0.08 175)",
    wide: true,
  },
];

export function MoodCollections({ className }: { className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3", className)}>
      {MOODS.map((mood) => {
        const Icon = mood.icon;
        return (
          <li key={mood.genre} className={cn(mood.wide && "col-span-2 sm:col-span-1")}>
            <Link
              href={`/anime?tur=${encodeURIComponent(mood.genre)}`}
              className="press group relative flex h-full min-h-[7.5rem] flex-col justify-between overflow-hidden rounded-surface border bg-card p-3.5 shadow-surface transition-colors duration-200 hover:border-line-strong hover:bg-accent sm:min-h-[9rem] sm:p-4"
            >
              <span className="relative flex items-start justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-control border bg-secondary text-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="size-4 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </span>
              <span className="relative mt-4">
                <span className="block text-[0.92rem] leading-tight font-semibold tracking-[-0.02em] sm:text-base">
                  {mood.title}
                </span>
                <span className="mt-0.5 block text-[0.72rem] leading-snug text-muted-foreground sm:text-xs">
                  {mood.text}
                </span>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-item border bg-secondary px-2 py-0.5 text-[0.62rem] font-semibold tracking-wide uppercase text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: mood.color }}
                  />
                  {labelOf(GENRE_LABELS, mood.genre) ?? mood.genre}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
