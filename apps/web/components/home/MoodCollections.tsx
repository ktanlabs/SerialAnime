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
  gradient: string;
  /** Mobilde geniş kutu (2 sütun yerine tam satır). */
  wide?: boolean;
}

const MOODS: Mood[] = [
  {
    title: "Aksiyon gecesi",
    text: "Dövüş, kovalamaca, yüksek gerilim",
    genre: "Action",
    icon: Swords,
    gradient: "linear-gradient(135deg, oklch(0.35 0.13 25), oklch(0.5 0.16 45))",
    wide: true,
  },
  {
    title: "Kahkaha molası",
    text: "Hafif ve keyifli bölümler",
    genre: "Comedy",
    icon: Laugh,
    gradient: "linear-gradient(135deg, oklch(0.4 0.12 85), oklch(0.56 0.14 65))",
  },
  {
    title: "Romantik akşam",
    text: "Kalbinin hızlandığı hikâyeler",
    genre: "Romance",
    icon: Heart,
    gradient: "linear-gradient(135deg, oklch(0.36 0.14 350), oklch(0.52 0.16 5))",
  },
  {
    title: "Başka dünyalar",
    text: "Fantastik evrenler ve macera",
    genre: "Fantasy",
    icon: Rocket,
    gradient: "linear-gradient(135deg, oklch(0.32 0.13 280), oklch(0.48 0.15 300))",
  },
  {
    title: "Gizem & gerilim",
    text: "Sonuna kadar merakta kal",
    genre: "Mystery",
    icon: Ghost,
    gradient: "linear-gradient(135deg, oklch(0.26 0.06 250), oklch(0.4 0.1 220))",
  },
  {
    title: "Sakin ve iyileştirici",
    text: "Yavaş, sıcak, gündelik hayat",
    genre: "Slice of Life",
    icon: Drama,
    gradient: "linear-gradient(135deg, oklch(0.42 0.09 165), oklch(0.56 0.1 190))",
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
              className="group relative flex h-full min-h-[7.5rem] flex-col justify-between overflow-hidden rounded-2xl p-3.5 text-white ring-1 ring-white/10 transition-transform duration-200 active:scale-[0.99] sm:min-h-[9rem] sm:p-4"
              style={{ backgroundImage: mood.gradient }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-white/10 blur-xl transition-transform duration-300 group-hover:scale-125"
              />
              <span className="relative flex items-start justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-full bg-black/25 ring-1 ring-white/15 backdrop-blur-sm">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="size-4 text-white/70 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white"
                  aria-hidden="true"
                />
              </span>
              <span className="relative mt-4">
                <span className="block text-[0.92rem] leading-tight font-semibold tracking-[-0.02em] sm:text-base">
                  {mood.title}
                </span>
                <span className="mt-0.5 block text-[0.72rem] leading-snug text-white/75 sm:text-xs">
                  {mood.text}
                </span>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[0.62rem] font-semibold tracking-wide uppercase ring-1 ring-white/10">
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
