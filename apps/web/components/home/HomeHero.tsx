"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarDays, ChevronRight, Layers, Play, Radio, Star } from "lucide-react";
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
 * Ana sayfa vitrini: "yayın masası".
 *
 * Tek bir büyük afişe tıklamak yerine sağdaki kuşaktan seçim yapılır; seçim anında değişir
 * (kendiliğinden dönen slayt yok). Solda başlık ve künye, sağda sıradaki yayınlar durur.
 */
export function HomeHero({ items, greeting }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const active = items[Math.min(index, items.length - 1)] ?? null;
  const lineup = items.slice(0, 3);

  if (!active) {
    return (
      <section aria-label="Öne çıkan anime" className="rise-in">
        <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] bg-[oklch(0.16_0.03_275)] text-white shadow-float">
          <div className="accent-gradient absolute inset-0 -z-10 opacity-80" aria-hidden="true" />
          <div className="flex min-h-[19rem] flex-col justify-end gap-4 p-6 sm:min-h-[23rem] sm:p-9">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-white/70">
              <Radio className="size-3.5" aria-hidden="true" />
              Yayın masası
            </p>
            <h1 className="max-w-xl font-display text-[2.2rem] font-bold leading-[1.02] tracking-[-0.03em] sm:text-[3rem]">
              İzlediğin her bölüm burada biriksin
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, arkadaşlarınla aynı akşamı paylaş.
            </p>
            <Link
              href="/kayit"
              className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black shadow-float"
            >
              Ücretsiz katıl
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const meta = [
    labelOf(FORMAT_LABELS, active.format),
    active.seasonYear,
    active.episodes ? `${active.episodes} bölüm` : null,
  ].filter(Boolean);
  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const genres = active.genres.slice(0, 3);

  return (
    <section aria-label="Öne çıkan anime" className="rise-in">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] bg-[oklch(0.145_0.025_275)] text-white shadow-float">
        {(active.bannerUrl ?? active.coverUrl) ? (
          <Image
            key={active.id}
            src={(active.bannerUrl ?? active.coverUrl) as string}
            alt=""
            fill
            priority={index === 0}
            unoptimized
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="-z-10 scale-105 object-cover object-[center_24%] opacity-60"
          />
        ) : (
          <div className="accent-gradient absolute inset-0 -z-10 opacity-80" aria-hidden="true" />
        )}

        {/* Sinema salonu: üstten alta koyulaşan perde + soldan sağa okunabilirlik. */}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,oklch(0.11_0.03_275/0.98),oklch(0.11_0.03_275/0.6)_46%,oklch(0.11_0.03_275/0.3))]" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.11_0.03_275/0.9),transparent_62%)]" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -left-24 -top-24 -z-10 size-80 rounded-full bg-[oklch(0.75_0.18_280/0.22)] blur-3xl"
          aria-hidden="true"
        />

        <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-h-[23rem] flex-col justify-between gap-6 p-4 sm:min-h-[29rem] sm:gap-8 sm:p-8 lg:min-h-[32rem] lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-white/65">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[oklch(0.8_0.17_25)] opacity-60" />
                  <span className="relative size-2 rounded-full bg-[oklch(0.8_0.17_25)]" />
                </span>
                Şu an yayında
                <span className="text-white/35">/</span>
                {greeting ?? "Sezon vitrini"}
              </p>

              {lineup.length > 1 ? (
                <div className="flex gap-1.5 lg:hidden">
                  {lineup.map((chapter, chapterIndex) => (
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
                          chapterIndex === index ? "bg-white" : "bg-white/30",
                        )}
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="max-w-2xl">
              <h1 className="text-balance break-words font-display text-[2rem] font-bold leading-[1.02] tracking-[-0.035em] text-white sm:text-[3.2rem] sm:leading-[0.98] lg:text-[3.75rem]">
                {active.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/75">
                {meta.map((part) => (
                  <span key={part} className="inline-flex items-center gap-1.5">
                    <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                    {part}
                  </span>
                ))}
                {score ? (
                  <span className="inline-flex items-center gap-1 text-white">
                    <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                    {score}
                  </span>
                ) : null}
              </div>

              {active.synopsis ? (
                <p className="mt-4 hidden max-w-xl text-sm leading-relaxed text-white/72 sm:line-clamp-3 sm:block">
                  {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-7">
                <Link
                  href={`/anime/${active.slug}`}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black shadow-float transition-transform active:scale-[0.98]"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  İzlemeye başla
                </Link>
                <Link
                  href={`/anime/${active.slug}#bolumler`}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  Bölümler
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>

              {genres.length > 0 ? (
                <ul className="mt-5 flex flex-wrap gap-1.5">
                  {genres.map((genre) => (
                    <li key={genre}>
                      <Link
                        href={`/anime?tur=${encodeURIComponent(genre)}`}
                        className="inline-flex h-7 items-center rounded-full border border-white/15 bg-white/5 px-2.5 text-[0.7rem] font-semibold text-white/70 transition-colors hover:border-white/35 hover:text-white"
                      >
                        {labelOf(GENRE_LABELS, genre)}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-white/50">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Her gün yeni bölüm
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="size-3.5" aria-hidden="true" />
                Türkçe altyazı
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Radio className="size-3.5" aria-hidden="true" />
                Reklamsız
              </span>
            </div>
          </div>

          {/* Sıradaki kuşak: masaüstünde dikey, mobilde yatay kaydırılabilir. */}
          <div className="border-t border-white/10 bg-black/25 p-4 backdrop-blur-sm sm:p-5 lg:border-l lg:border-t-0 lg:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-white/55">Sıradaki</p>
              <Link href="/anime" className="inline-flex items-center gap-1 text-xs font-semibold text-white/70 hover:text-white">
                Katalog
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {lineup.length > 1 ? (
              <ol className="rail mt-3 gap-2 lg:flex-col lg:overflow-visible">
                {lineup.map((chapter, chapterIndex) => {
                  const isActive = chapterIndex === index;
                  return (
                    <li key={chapter.id} className="w-[15rem] shrink-0 lg:w-auto">
                      <button
                        type="button"
                        onClick={() => setIndex(chapterIndex)}
                        aria-pressed={isActive}
                        className={cn(
                          "group flex w-full items-center gap-3 rounded-[var(--radius-card)] border p-2 pr-3 text-left transition-colors",
                          isActive
                            ? "border-white/40 bg-white/15"
                            : "border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/10",
                        )}
                      >
                        <span className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.55rem)] bg-white/10">
                          {chapter.coverUrl ? (
                            <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.65rem] font-bold uppercase tracking-wider text-white/45">
                            {String(chapterIndex + 1).padStart(2, "0")}
                          </span>
                          <span className="mt-0.5 block truncate text-sm font-semibold text-white">{chapter.title}</span>
                          <span className="mt-0.5 block truncate text-[0.7rem] text-white/55">
                            {[chapter.seasonYear, chapter.episodes ? `${chapter.episodes} bölüm` : null].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <ChevronRight
                          className={cn(
                            "size-4 shrink-0 text-white/35 transition-transform group-hover:translate-x-0.5",
                            isActive && "text-white/80",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-white/60">Katalog hazırlanıyor.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
