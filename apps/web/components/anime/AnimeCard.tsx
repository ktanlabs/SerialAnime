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
 * hover'da havaya kalkması (`poster` yardımcı sınıfı). Başlık afişin altında durur
 * (Prime Video düzeni): telefonda hover yok, kullanıcı neye baktığını okumalı.
 *
 * Metin alanı iki satıra sabittir: kısa ya da uzun başlık fark etmeksizin rafın
 * bütün kartları aynı yükseklikte kalır, alt kenarlar birbirini tutar.
 *
 * Hızlı eylem düğmesi bağlantının DIŞINDA, afişin kapladığı alana hizalanmış bir
 * katmanda durur; böylece iç içe etkileşimli öğe oluşmaz ve tıklama karta gitmez.
 */
export function AnimeCard({ anime, priority = false, fluid = false, rank, hideQuickAction = false }: AnimeCardProps) {
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <div
      className={cn(
        "group relative",
        fluid ? "w-full min-w-0" : "w-[8.75rem] shrink-0 sm:w-40 lg:w-[10.5rem]",
      )}
    >
      <Link href={`/anime/${anime.slug}`} className="flex flex-col gap-2 rounded-lg">
        <div
          className="poster relative aspect-[2/3] overflow-hidden bg-muted"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {anime.coverUrl ? (
            <Image
              src={anime.coverUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 168px, (min-width: 640px) 160px, 140px"
              priority={priority}
              unoptimized
              className="object-cover"
            />
          ) : null}

          {/* Hover'da afişin ortasında beliren oynat işareti: kartın nereye gittiğini söyler. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <span className="grid size-11 place-items-center rounded-full bg-white/95 text-black shadow-lg">
              <Play className="size-4 fill-current" />
            </span>
          </span>

          {score ? (
            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[0.68rem] font-semibold tabular-nums text-white backdrop-blur-sm">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              <span className="sr-only">Puan</span>
              {score}
            </span>
          ) : null}

          {rank ? (
            <span
              className={cn(
                "absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-md text-[0.7rem] font-bold tabular-nums backdrop-blur-sm",
                rank <= 3 ? "bg-primary text-primary-foreground" : "bg-black/70 text-white",
              )}
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}
        </div>

        <div className="min-w-0 px-0.5">
          <p className="line-clamp-2 min-h-[2.75em] text-[0.82rem] leading-snug font-medium sm:text-[0.86rem]">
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
