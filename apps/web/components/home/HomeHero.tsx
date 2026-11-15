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
 * Görsel öne çıkar, metin kartın içinde kalır: küçük ekranda bile başlık bir fotoğrafın
 * üstüne binmez. Sağdaki "Sıradaki" listesi tek dokunuşla vitrini değiştirir; otomatik
 * dönen slayt yok, kullanıcı ne izlediğini kaybetmez.
 */
export function HomeHero({ items, greeting }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const active = items[Math.min(index, items.length - 1)] ?? null;
  const lineup = items.slice(0, 3);

  if (!active) {
    return (
      <section aria-label="Öne çıkan anime" className="reveal">
        <div className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface">
          <div className="relative overflow-hidden px-5 py-10 sm:px-8 sm:py-14">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent-soft blur-3xl"
            />
            <p className="eyebrow relative">SerialAnime</p>
            <h1 className="relative mt-2 max-w-xl text-[1.9rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-[2.6rem]">
              İzlediğin her bölüm burada birikir
            </h1>
            <p className="relative mt-3 max-w-md text-sm leading-relaxed text-muted text-pretty sm:text-[0.95rem]">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, aynı akşamı toplulukla paylaş.
            </p>
            <div className="relative mt-6 flex flex-wrap items-center gap-2">
              <Link
                href="/kayit"
                className="press inline-flex h-11 items-center gap-2 rounded-[var(--radius-field)] bg-accent px-5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
              >
                Ücretsiz katıl
              </Link>
              <Link
                href="/anime"
                className="press inline-flex h-11 items-center gap-1 rounded-[var(--radius-field)] border border-line-strong px-4 text-sm font-medium hover:bg-surface-2"
              >
                Kataloğa göz at
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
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
  const image = active.bannerUrl ?? active.coverUrl;

  return (
    <section aria-label="Öne çıkan anime" className="reveal">
      <div className={cn("grid gap-4", lineup.length > 1 && "lg:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]")}>
        <div className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface">
          <Link
            href={`/anime/${active.slug}`}
            className="cover-zoom relative block aspect-[16/10] overflow-hidden bg-surface-2 sm:aspect-[2.1/1]"
            style={active.coverColor ? { backgroundColor: active.coverColor } : undefined}
            aria-label={`${active.title} sayfasına git`}
          >
            {image ? (
              <>
                <Image
                  key={active.id}
                  src={image}
                  alt=""
                  fill
                  priority={index === 0}
                  unoptimized
                  sizes="(min-width: 1024px) 780px, 100vw"
                  className="object-cover object-[center_28%]"
                />
                <span className="absolute inset-0 gradient-veil" aria-hidden="true" />
              </>
            ) : null}

            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-[0.375rem] bg-black/60 px-2 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm">
              Öne çıkan
            </span>
            {score ? (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-[0.375rem] bg-black/60 px-2 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm">
                <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                {score}
              </span>
            ) : null}
          </Link>

          <div className="flex flex-col gap-3 p-4 sm:p-6">
            {greeting ? <p className="text-xs font-medium text-muted">{greeting}</p> : null}

            <h1 className="text-[1.55rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-[2.15rem]">
              {active.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {meta.map((part, i) => (
                <span key={part} className="inline-flex items-center gap-2">
                  {i > 0 ? <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" /> : null}
                  {part}
                </span>
              ))}
              {genres.length > 0 ? <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" /> : null}
              {genres.map((genre) => (
                <Link
                  key={genre}
                  href={`/anime?tur=${encodeURIComponent(genre)}`}
                  className="press transition-colors hover:text-fg"
                >
                  {labelOf(GENRE_LABELS, genre)}
                </Link>
              ))}
            </div>

            {active.synopsis ? (
              <p className="line-clamp-2 max-w-2xl text-sm leading-relaxed text-muted text-pretty sm:line-clamp-3">
                {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Link
                href={`/anime/${active.slug}/bolum/1`}
                className="press inline-flex h-11 items-center gap-2 rounded-[var(--radius-field)] bg-accent px-5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                İzlemeye başla
              </Link>
              <Link
                href={`/anime/${active.slug}`}
                className="press inline-flex h-11 items-center gap-1 rounded-[var(--radius-field)] border border-line-strong px-4 text-sm font-medium hover:bg-surface-2"
              >
                Detay ve bölümler
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {lineup.length > 1 ? (
          <aside
            aria-label="Vitrindeki diğer animeler"
            className="flex flex-col rounded-[var(--radius-sheet)] border border-line bg-surface p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <p className="text-xs font-medium text-muted">Sıradaki</p>
              <Link
                href="/anime"
                className="press text-xs font-medium text-muted transition-colors hover:text-fg"
              >
                Tüm katalog
              </Link>
            </div>

            <ol className="mt-2 flex flex-1 flex-col gap-1">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === index;
                return (
                  <li key={chapter.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-[var(--radius-field)] border p-2 text-left",
                        isActive
                          ? "border-accent/40 bg-accent-soft/50"
                          : "border-transparent hover:bg-surface-2",
                      )}
                    >
                      <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-[0.3rem] bg-surface-2">
                        {chapter.coverUrl ? (
                          <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.84rem] font-medium">{chapter.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {[chapter.seasonYear, chapter.episodes ? `${chapter.episodes} bölüm` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      {isActive ? (
                        <span className="mr-1 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
