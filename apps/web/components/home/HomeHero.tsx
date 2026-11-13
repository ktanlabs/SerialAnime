"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Layers, Play, Star } from "lucide-react";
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
 * Ana sayfa vitrini: tek büyük afiş, yanında "sırada" listesi.
 * Afişe tıklamak yerine listeden seçim yapılır; seçim anında değişir (kendiliğinden dönen slayt yok).
 * Mobilde görselin üstündeki üç çubuk, masaüstünde sağdaki liste seçim işini görür.
 */
export function HomeHero({ items, greeting }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const active = items[Math.min(index, items.length - 1)] ?? null;
  const chapters = items.slice(0, 3);

  if (!active) {
    return (
      <section aria-label="Öne çıkan anime" className="rise-in">
        <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface-2">
          <div className="accent-gradient absolute inset-0 -z-10" aria-hidden="true" />
          <div className="flex min-h-[18rem] flex-col justify-end gap-4 p-6 sm:min-h-[22rem] sm:p-9">
            <h1 className="max-w-xl font-display text-[2rem] font-bold leading-[1.05] tracking-[-0.02em] text-accent-fg sm:text-[2.7rem]">
              İzlediğin her bölüm burada biriksin
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-accent-fg/85 sm:text-base">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, arkadaşlarınla aynı akşamı paylaş.
            </p>
            <Link
              href="/kayit"
              className="inline-flex h-11 w-fit items-center rounded-full bg-surface px-5 text-sm font-bold text-fg shadow-float"
            >
              Ücretsiz katıl
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const meta = [labelOf(FORMAT_LABELS, active.format), active.seasonYear, active.episodes ? `${active.episodes} bölüm` : null].filter(
    Boolean,
  );
  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const genres = active.genres.slice(0, 3);

  return (
    <section aria-label="Öne çıkan anime">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface-2 shadow-card">
        {(active.bannerUrl ?? active.coverUrl) ? (
          <Image
            key={active.id}
            src={(active.bannerUrl ?? active.coverUrl) as string}
            alt=""
            fill
            priority={index === 0}
            unoptimized
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="-z-10 scale-105 object-cover object-[center_22%]"
          />
        ) : (
          <div className="accent-gradient absolute inset-0 -z-10" aria-hidden="true" />
        )}

        {/* Okunabilirlik: alttan yukarı koyulaşan örtü + solda ek koyulaşma. */}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,oklch(0.11_0.02_275/0.97),oklch(0.11_0.02_275/0.74)_42%,oklch(0.11_0.02_275/0.2))]" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.11_0.02_275/0.8),transparent_70%)]" aria-hidden="true" />

        <div className="flex min-h-[25rem] flex-col justify-between gap-6 p-5 sm:min-h-[27rem] sm:p-8 lg:min-h-[30rem] lg:p-10">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-white/70">{greeting ?? "Şu an trend"}</p>

            {chapters.length > 1 ? (
              <div className="flex gap-1.5 lg:hidden">
                {chapters.map((chapter, chapterIndex) => (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => setIndex(chapterIndex)}
                    aria-label={`${chapter.title} öne çıkar`}
                    aria-pressed={chapterIndex === index}
                    className="grid h-8 w-9 place-items-center"
                  >
                    <span
                      className={cn(
                        "block h-1 w-full rounded-full transition-colors",
                        chapterIndex === index ? "bg-white" : "bg-white/35",
                      )}
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-10">
            <div className="max-w-xl">
              <h1 className="font-display text-[2.1rem] font-bold leading-[1.03] tracking-[-0.03em] text-white sm:text-[2.8rem] lg:text-[3.3rem]">
                {active.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/80">
                {meta.map((part) => (
                  <span key={part}>{part}</span>
                ))}
                {score ? (
                  <span className="inline-flex items-center gap-1 text-white">
                    <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                    {score}
                  </span>
                ) : null}
                {genres.length > 0 ? (
                  <span className="text-white/60">{genres.map((genre) => labelOf(GENRE_LABELS, genre)).join(", ")}</span>
                ) : null}
              </div>

              {active.synopsis ? (
                <p className="mt-3 hidden max-w-lg text-sm leading-relaxed text-white/75 sm:line-clamp-2 sm:block">
                  {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
                </p>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/anime/${active.slug}`}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black shadow-float transition-transform active:scale-[0.98]"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  İzle
                </Link>
                <Link
                  href="/anime"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  Kataloğa göz at
                </Link>
              </div>
            </div>

            {chapters.length > 1 ? (
              <ol className="hidden flex-col gap-1 lg:flex" aria-label="Sıradaki öne çıkanlar">
                {chapters.map((chapter, chapterIndex) => {
                  const isActive = chapterIndex === index;
                  return (
                    <li key={chapter.id}>
                      <button
                        type="button"
                        onClick={() => setIndex(chapterIndex)}
                        aria-pressed={isActive}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-[var(--radius-card)] border p-1.5 pr-3 text-left transition-colors",
                          isActive
                            ? "border-white/40 bg-white/15 backdrop-blur-md"
                            : "border-white/10 bg-black/30 backdrop-blur-md hover:border-white/25 hover:bg-black/45",
                        )}
                      >
                        <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.5rem)] bg-white/10">
                          {chapter.coverUrl ? (
                            <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.82rem] font-semibold text-white">{chapter.title}</span>
                          <span className="mt-0.5 flex items-center gap-2 text-[0.7rem] text-white/60">
                            {chapter.seasonYear ? (
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="size-3" aria-hidden="true" />
                                {chapter.seasonYear}
                              </span>
                            ) : null}
                            {chapter.episodes ? (
                              <span className="inline-flex items-center gap-1">
                                <Layers className="size-3" aria-hidden="true" />
                                {chapter.episodes}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
