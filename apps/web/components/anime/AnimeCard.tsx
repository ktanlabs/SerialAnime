import Image from "next/image";
import Link from "next/link";
import { Play, Star } from "lucide-react";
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
 * 2:3 afiş kartı — yayın platformu rafının temel taşı.
 *
 * Afiş çerçevesizdir: kartı sayfadan ayıran şey çizgi değil, görselin kendisi ve
 * hover'da havaya kalkması (`poster` yardımcı sınıfı). Afişin altına inen hafif
 * karartma, başlık altındaki bilgiyi taşır; dokunmatik cihazda hover yok, kullanıcı
 * neye baktığını afişin altından okur.
 *
 * Metin alanı iki satıra sabittir: kısa ya da uzun başlık fark etmeksizin rafın
 * bütün kartları aynı yükseklikte kalır, alt kenarlar birbirini tutar.
 */
export function AnimeCard({ anime, priority = false, fluid = false, rank, hideQuickAction = false }: AnimeCardProps) {
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <div
      className={cn(
        "group relative",
        fluid ? "w-full min-w-0" : "w-[8.5rem] shrink-0 sm:w-40 lg:w-[10.5rem]",
      )}
    >
      <Link href={`/anime/${anime.slug}`} className="flex flex-col gap-2 rounded-lg">
        <div
          className="poster relative aspect-[2/3] overflow-hidden rounded-lg bg-muted ring-1 ring-white/5"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {anime.coverUrl ? (
            <Image
              src={anime.coverUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 168px, (min-width: 640px) 160px, 136px"
              priority={priority}
              unoptimized
              className="object-cover"
            />
          ) : null}

          {/* Afişin dibine inen ışık: başlık her zaman afişten ayrışır. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent opacity-80"
          />

          {/* Hover'da afişin ortasında beliren oynat işareti. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <span className="grid size-12 place-items-center rounded-full bg-white text-black shadow-lg">
              <Play className="size-4 fill-current" />
            </span>
          </span>

          {score ? (
            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[0.68rem] font-semibold tabular-nums text-white backdrop-blur-sm">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              <span className="sr-only">Puan</span>
              {score}
            </span>
          ) : null}

          {rank ? (
            <span
              className={cn(
                "absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full text-[0.72rem] font-bold tabular-nums backdrop-blur-sm",
                rank <= 3 ? "bg-primary text-primary-foreground" : "bg-black/65 text-white",
              )}
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}
        </div>

        <div className="min-w-0 px-0.5">
          <p className="line-clamp-2 min-h-[2.75em] text-[0.83rem] font-semibold leading-snug tracking-[-0.01em] sm:text-[0.88rem]">
            {anime.title}
          </p>
          <p className="mt-0.5 min-h-[1.2em] truncate text-[0.72rem] leading-[1.2] text-muted-foreground">
            {meta}
          </p>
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
