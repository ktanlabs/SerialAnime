import Image from "next/image";
import Link from "next/link";
import { Play, Star } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface HomeHeroProps {
  anime: AnimeCardData | null;
  /** Girişli kullanıcıya selamlama; yoksa nötr başlık gösterilir. */
  greeting?: string | null;
}

/**
 * Ana sayfanın vitrini: öne çıkan anime, kapak görseli + okunabilirlik için koyu örtü üzerinde.
 * Görsel tek bir `next/image` ile (LCP) yüklenir; kapak yoksa marka gradyanı gösterilir.
 */
export function HomeHero({ anime, greeting }: HomeHeroProps) {
  const meta = anime
    ? [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear, anime.episodes ? `${anime.episodes} bölüm` : null]
        .filter(Boolean)
        .join(" · ")
    : "";
  const score = anime?.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <section aria-label="Öne çıkan anime" className="rise-in">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2 shadow-card">
        {anime?.coverUrl ? (
          <Image
            src={anime.coverUrl}
            alt=""
            fill
            priority
            unoptimized
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="-z-10 scale-110 object-cover object-top opacity-70 blur-[2px]"
          />
        ) : (
          <div className="accent-gradient absolute inset-0 -z-10" aria-hidden="true" />
        )}
        <div
          className={cn(
            "absolute inset-0 -z-10",
            anime?.coverUrl
              ? "gradient-veil"
              : "bg-[linear-gradient(to_top,oklch(0.12_0.02_275/0.92),oklch(0.12_0.02_275/0.5)_55%,oklch(0.12_0.02_275/0.25))]",
          )}
          aria-hidden="true"
        />

        <div className="flex min-h-[21rem] flex-col justify-end gap-4 p-5 sm:min-h-[23rem] sm:p-8 lg:min-h-[26rem]">
          <div className="max-w-2xl">
            <p className="eyebrow text-white/70">{greeting ?? "SerialAnime"}</p>
            <h1 className="mt-1.5 font-display text-[1.9rem] font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
              {anime ? anime.title : "Anime günlüğün ve topluluğun"}
            </h1>
            <p className="mt-2.5 max-w-lg text-sm text-white/80 sm:text-[0.95rem]">
              {anime
                ? "Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet ve arkadaşlarınla aynı anda izle."
                : "İzlediklerini kaydet, arkadaşlarını takip et ve yeni sezonu kaçırma."}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
              {meta ? <span className="rounded-full bg-white/12 px-2.5 py-1 backdrop-blur-sm">{meta}</span> : null}
              {score ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 backdrop-blur-sm">
                  <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                  {score}
                </span>
              ) : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {anime ? (
                <Link
                  href={`/anime/${anime.slug}`}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black shadow-float transition-transform active:scale-[0.98]"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  İncele
                </Link>
              ) : null}
              <Link
                href={anime ? "/anime" : "/kayit"}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                {anime ? "Tüm animeler" : "Ücretsiz katıl"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
