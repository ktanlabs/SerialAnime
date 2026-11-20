import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCardQuickAction } from "@/components/anime/AnimeCardQuickAction";
import { cn } from "@/lib/core/cn";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeCardProps {
  anime: AnimeCardData;
  /** İlk ekrandaki kartlar için `true` (LCP). */
  priority?: boolean;
  /** Izgara içinde: kart sütun genişliğini doldurur (raf için sabit genişlik korunur). */
  fluid?: boolean;
  /** Sıralı rafta kartın sırası (ör. trend listesinde 1, 2, 3…). */
  rank?: number;
  /** Hızlı "kaydet" düğmesini gizle. */
  hideQuickAction?: boolean;
}

/**
 * 2:3 kapak kartı — vitrindeki afiş diliyle aynı: yuvarlak köşe, tek hairline
 * çerçeve, okunur tek tip rozet. Kapak yüklenene kadar AniList ana rengi görünür.
 *
 * Hızlı eylem düğmesi bağlantının DIŞINDA, afişin kapladığı alana hizalanmış bir
 * katmanda durur; böylece iç içe etkileşimli öğe oluşmaz ve tıklama karta gitmez.
 */
export function AnimeCard({ anime, priority = false, fluid = false, rank, hideQuickAction = false }: AnimeCardProps) {
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <div className={cn("press group relative", fluid ? "w-full min-w-0" : "w-[8.5rem] shrink-0 sm:w-36")}>
      <Link href={`/anime/${anime.slug}`} className="flex flex-col gap-2">
        <div
          className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10 transition-[transform,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-active:translate-y-0"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {anime.coverUrl ? (
            <Image
              src={anime.coverUrl}
              alt=""
              fill
              sizes="(min-width: 640px) 144px, 136px"
              priority={priority}
              unoptimized
              className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          ) : null}

          {score ? (
            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-background/85 px-1.5 py-0.5 text-[0.68rem] font-semibold tabular-nums text-foreground backdrop-blur-sm">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              <span className="sr-only">Puan</span>
              {score}
            </span>
          ) : null}

          {rank ? (
            <span
              className={cn(
                "absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-md text-[0.7rem] font-bold tabular-nums backdrop-blur-sm",
                rank <= 3 ? "bg-primary text-primary-foreground" : "bg-background/85 text-foreground",
              )}
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}
        </div>

        <div className="min-w-0">
          <p className="line-clamp-2 text-[0.82rem] font-medium leading-snug sm:text-[0.88rem]">{anime.title}</p>
          {meta ? <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p> : null}
        </div>
      </Link>

      {hideQuickAction ? null : (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
          <AnimeCardQuickAction animeId={anime.id} title={anime.title} />
        </div>
      )}
    </div>
  );
}
