"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Play, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcıya selamlama. */
  greeting?: string | null;
}

/**
 * Ana sayfa vitrini.
 *
 * Tek bir karar sunar: "bunu izle". Afiş, serif başlık ve tek birincil eylem;
 * sıradaki yayınlar sağda (mobilde altta) sakin bir liste olarak durur.
 * Kendiliğinden dönen slayt yok — kullanıcı ne izlediğini kaybetmez.
 */
export function HomeHero({ items, greeting }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const active = items[Math.min(index, items.length - 1)] ?? null;
  const lineup = items.slice(0, 3);

  if (!active) {
    return (
      <section aria-label="Öne çıkan anime" className="rise-in">
        <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] bg-[oklch(0.2_0.012_70)] text-white">
          <div className="flex min-h-[16rem] flex-col justify-end gap-4 p-6 sm:min-h-[20rem] sm:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">Yayın masası</p>
            <h1 className="max-w-xl text-[2rem] leading-[1.05] sm:text-[2.75rem]">
              İzlediğin her bölüm burada biriksin
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-white/75">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, arkadaşlarınla aynı akşamı paylaş.
            </p>
            <Link
              href="/kayit"
              className="inline-flex h-11 w-fit items-center gap-2 rounded-[var(--radius-field)] bg-white px-5 text-sm font-semibold text-black"
            >
              Ücretsiz katıl
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const meta = [
    active.seasonYear,
    labelOf(FORMAT_LABELS, active.format),
    active.episodes ? `${active.episodes} bölüm` : null,
  ].filter(Boolean);
  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const genres = active.genres.slice(0, 3);

  return (
    <section aria-label="Öne çıkan anime" className="rise-in">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] bg-[oklch(0.19_0.012_70)] text-white shadow-float">
        {(active.bannerUrl ?? active.coverUrl) ? (
          <Image
            key={active.id}
            src={(active.bannerUrl ?? active.coverUrl) as string}
            alt=""
            fill
            priority={index === 0}
            unoptimized
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="-z-10 object-cover object-[center_22%] opacity-70"
          />
        ) : null}

        {/* Okunabilirlik: alttan yukarı koyulaşan tek bir perde. */}
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,oklch(0.14_0.012_70/0.97)_10%,oklch(0.14_0.012_70/0.7)_52%,oklch(0.14_0.012_70/0.32))]"
          aria-hidden="true"
        />

        <div className="grid lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="flex min-h-[21rem] flex-col justify-end gap-4 p-5 sm:min-h-[26rem] sm:gap-5 sm:p-8 lg:min-h-[29rem] lg:p-10">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white/65">
              <span>Sezon vitrini</span>
              {greeting ? (
                <>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>{greeting}</span>
                </>
              ) : null}
            </div>

            <h1 className="max-w-2xl text-[2rem] leading-[1.04] text-white sm:text-[2.75rem] lg:text-[3.1rem]">
              {active.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.82rem] text-white/75">
              {meta.map((part, i) => (
                <span key={part} className="inline-flex items-center gap-2.5">
                  {i > 0 ? (
                    <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                  ) : null}
                  {part}
                </span>
              ))}
              {score ? (
                <span className="inline-flex items-center gap-1 text-white">
                  <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                </span>
              ) : null}
            </div>

            {active.synopsis ? (
              <p className="hidden max-w-xl text-sm leading-relaxed text-white/70 sm:line-clamp-3 sm:block">
                {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Link
                href={`/anime/${active.slug}`}
                className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-field)] bg-white px-5 text-sm font-semibold text-black transition-transform active:scale-[0.99]"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                İzlemeye başla
              </Link>
              <Link
                href={`/anime/${active.slug}#bolumler`}
                className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-field)] border border-white/25 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Bölümler
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            {genres.length > 0 ? (
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/55">
                {genres.map((genre) => (
                  <li key={genre}>
                    <Link href={`/anime?tur=${encodeURIComponent(genre)}`} className="hover:text-white">
                      {labelOf(GENRE_LABELS, genre)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {/* Sıradaki kuşak: mobilde yatay kaydırma, masaüstünde sağ kolon. */}
          {lineup.length > 1 ? (
            <div className="border-t border-white/10 bg-black/25 p-3 sm:p-4 lg:border-l lg:border-t-0 lg:p-5">
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-xs font-semibold text-white/55">Sıradaki</p>
                <Link href="/anime" className="text-xs font-semibold text-white/70 hover:text-white">
                  Katalog
                </Link>
              </div>

              <ol className="rail mt-2 gap-2 lg:flex-col lg:overflow-visible">
                {lineup.map((chapter, chapterIndex) => {
                  const isActive = chapterIndex === index;
                  return (
                    <li key={chapter.id} className="w-[14rem] shrink-0 lg:w-auto">
                      <button
                        type="button"
                        onClick={() => setIndex(chapterIndex)}
                        aria-pressed={isActive}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-[var(--radius-field)] border p-2 pr-2.5 text-left transition-colors",
                          isActive
                            ? "border-white/45 bg-white/10"
                            : "border-transparent hover:border-white/20 hover:bg-white/10",
                        )}
                      >
                        <span className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-[0.35rem] bg-white/10">
                          {chapter.coverUrl ? (
                            <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="36px" className="object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">{chapter.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-white/55">
                            {[chapter.seasonYear, chapter.episodes ? `${chapter.episodes} bölüm` : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
