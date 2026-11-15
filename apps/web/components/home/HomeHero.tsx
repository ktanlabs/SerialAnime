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
      <section aria-label="Öne çıkan anime">
        <div className="rounded-[var(--radius-sheet)] border border-line bg-surface p-6 sm:p-8">
          <p className="text-xs font-medium text-muted">Yayın masası</p>
          <h1 className="mt-2 max-w-xl text-[1.6rem] leading-tight tracking-tight sm:text-[2.1rem]">
            İzlediğin her bölüm burada biriksin
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
            Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, arkadaşlarınla aynı akşamı paylaş.
          </p>
          <Link
            href="/kayit"
            className="mt-4 inline-flex h-10 items-center rounded-[var(--radius-field)] bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
          >
            Ücretsiz katıl
          </Link>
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
    <section aria-label="Öne çıkan anime">
      <div
        className={cn(
          "grid gap-3",
          lineup.length > 1 && "lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]",
        )}
      >
        <div className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface">
          <div
            className="relative aspect-[16/9] overflow-hidden bg-surface-2 sm:aspect-[2.2/1]"
            style={active.coverColor ? { backgroundColor: active.coverColor } : undefined}
          >
            {(active.bannerUrl ?? active.coverUrl) ? (
              <Image
                key={active.id}
                src={(active.bannerUrl ?? active.coverUrl) as string}
                alt=""
                fill
                priority={index === 0}
                unoptimized
                sizes="(min-width: 1024px) 760px, 100vw"
                className="object-cover object-[center_25%]"
              />
            ) : null}
            {active.bannerUrl ?? active.coverUrl ? (
              <div className="absolute inset-x-0 bottom-0 h-16 gradient-veil" aria-hidden="true" />
            ) : null}
            <span className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm">
              Öne çıkan
            </span>
            {score ? (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm">
                <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                {score}
              </span>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5 p-4 sm:p-5">
            {greeting ? <p className="text-xs font-medium text-muted">{greeting}</p> : null}

            <h1 className="text-[1.45rem] leading-tight tracking-tight sm:text-[1.9rem]">{active.title}</h1>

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
                  className="transition-colors hover:text-fg"
                >
                  {labelOf(GENRE_LABELS, genre)}
                </Link>
              ))}
            </div>

            {active.synopsis ? (
              <p className="line-clamp-2 text-sm leading-relaxed text-muted">
                {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Link
                href={`/anime/${active.slug}`}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-field)] bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                İzlemeye başla
              </Link>
              <Link
                href={`/anime/${active.slug}#bolumler`}
                className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-field)] border border-line px-3.5 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
              >
                Bölümler
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {lineup.length > 1 ? (
        <aside
          aria-label="Sıradaki yayınlar"
          className="flex flex-col rounded-[var(--radius-sheet)] border border-line bg-surface p-3 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className="text-xs font-medium text-muted">Sıradaki</p>
            <Link href="/anime" className="text-xs font-medium text-muted transition-colors hover:text-fg">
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
                        "flex w-full items-center gap-3 rounded-[var(--radius-field)] border p-2 text-left transition-colors",
                        isActive
                          ? "border-accent/40 bg-accent-soft/50"
                          : "border-transparent hover:bg-surface-2",
                      )}
                    >
                      <span className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-[0.3rem] bg-surface-2">
                        {chapter.coverUrl ? (
                          <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="36px" className="object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.82rem] font-medium">{chapter.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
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
        </aside>
        ) : null}
      </div>
    </section>
  );
}
