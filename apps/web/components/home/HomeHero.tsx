"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Play, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import { buttonVariants } from "@/components/ui/button";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

/** İlk ziyaret vitrinindeki tür kısayolları: en çok aranan türler. */
const FIRST_VISIT_GENRES = ["Action", "Romance", "Fantasy", "Comedy", "Sci-Fi", "Slice of Life"] as const;

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcıya selamlama. */
  greeting?: string | null;
}

/**
 * Ana sayfa vitrini — mobil önce.
 *
 * Telefonda afiş tam genişlikte bir kart olur: görsel üstte, başlık ve tek eylem
 * altta. Masaüstünde sağda "sıradaki" listesi açılır. Otomatik dönen slayt yok.
 */
export function HomeHero({ items, greeting }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const lineup = items.slice(0, 3);
  const active = items[Math.min(index, lineup.length - 1)] ?? null;

  if (!active) {
    /*
     * İlk ziyaret vitrini. Veri gelmediğinde (ya da hiç vitrin yokken) boş bir kart yerine
     * markanın ilk izlenimini kuran bir alan: başlık, iki eylem ve elle seçilmiş tür kısayolları.
     * Süs değil: ziyaretçiyi doğrudan kataloğa sokan gerçek bağlantılar.
     */
    return (
      <section aria-label="Öne çıkan anime" className="reveal">
        <div className="relative isolate overflow-hidden rounded-2xl border border-border bg-card">
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              backgroundImage:
                "radial-gradient(120% 90% at 12% 0%, color-mix(in oklab, var(--primary) 22%, transparent) 0%, transparent 62%), radial-gradient(90% 80% at 92% 12%, color-mix(in oklab, var(--sakura) 18%, transparent) 0%, transparent 66%)",
            }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent"
          />

          <div className="px-5 py-10 sm:px-8 sm:py-14 lg:py-16">
            <p className="eyebrow">SerialAnime</p>
            <h1 className="mt-2 max-w-xl text-[2rem] leading-[1.03] font-semibold tracking-[-0.04em] text-balance sm:text-[2.75rem]">
              İzlediğin her bölüm burada birikir
            </h1>
            <p className="mt-3 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground text-pretty">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, aynı akşamı toplulukla paylaş.
            </p>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link href="/kayit" className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}>
                Ücretsiz katıl
              </Link>
              <Link
                href="/anime"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full sm:w-auto")}
              >
                Kataloğa göz at
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 flex flex-col gap-2 border-t border-border/70 pt-5">
              <p className="text-xs font-medium text-muted-foreground">Türden başla</p>
              <ul className="flex flex-wrap gap-1.5">
                {FIRST_VISIT_GENRES.map((genre) => (
                  <li key={genre}>
                    <Link
                      href={`/anime?tur=${encodeURIComponent(genre)}`}
                      className="press inline-flex h-11 items-center rounded-full border border-border bg-card/80 px-3.5 text-[0.8rem] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {labelOf(GENRE_LABELS, genre) ?? genre}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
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
  const image = active.bannerUrl ?? active.coverUrl;

  return (
    <section aria-label="Öne çıkan anime" className="reveal flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-4">
        <article
          className="relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-2xl border border-border bg-card sm:min-h-[22rem] lg:min-h-[26rem]"
          style={active.coverColor ? { backgroundColor: active.coverColor } : undefined}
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
                sizes="(min-width: 1024px) 800px, 100vw"
                className="-z-10 object-cover object-[center_30%]"
              />
              <span className="absolute inset-0 -z-10 gradient-veil" aria-hidden="true" />
            </>
          ) : null}

          {/*
            Üst bilgi tek satır: iki ayrı "pill" kutusu görselin üzerinde gereksiz gürültü
            yaratıyordu. Etiket artık başlığın üstünde küçük bir künye satırı.
          */}
          <p className="flex flex-wrap items-center gap-x-1.5 px-4 pt-4 text-[0.72rem] font-semibold text-white/80 sm:px-6 sm:pt-6">
            Öne çıkan
            {score ? (
              <>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-white/90">
                  <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                  {score}
                </span>
              </>
            ) : null}
          </p>

          <div className="mt-auto flex flex-col gap-3 p-4 pt-3 text-white sm:p-6 sm:pt-4">
            {greeting ? <p className="text-xs text-white/70">{greeting}</p> : null}

            <h1 className="text-[1.9rem] leading-[1.03] font-semibold tracking-[-0.04em] text-balance sm:text-[2.4rem]">
              {active.title}
            </h1>

            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.78rem] text-white/75">
              {meta.map((part) => (
                <span key={String(part)}>{part}</span>
              ))}
              {active.genres.slice(0, 2).map((genre) => (
                <span key={genre} className="before:mr-2 before:text-white/35 before:content-['·']">
                  {labelOf(GENRE_LABELS, genre)}
                </span>
              ))}
            </p>

            {active.synopsis ? (
              <p className="line-clamp-2 max-w-lg text-[0.85rem] leading-relaxed text-white/80 sm:text-sm">
                {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </p>
            ) : null}

            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <Link
                href={`/anime/${active.slug}/bolum/1`}
                className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                İzlemeye başla
              </Link>
              <Link
                href={`/anime/${active.slug}`}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "w-full border-white/25 bg-white/12 text-white hover:bg-white/20 sm:w-auto",
                )}
              >
                Detay ve bölümler
              </Link>
            </div>
          </div>
        </article>

        {lineup.length > 1 ? (
          <aside aria-label="Vitrindeki diğer animeler" className="hidden flex-col rounded-2xl border border-border bg-card p-2.5 lg:flex">
            <div className="flex items-center justify-between px-1 pb-1.5">
              <p className="text-xs text-muted-foreground">Sıradaki</p>
              <Link href="/anime" className="press text-xs font-medium text-muted-foreground hover:text-foreground">
                Tüm katalog
              </Link>
            </div>
            <ol className="flex flex-1 flex-col gap-1">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === index;
                return (
                  <li key={chapter.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-lg border p-2 text-left",
                        /*
                          Seçili satır eskiden düz mavi dolguydu: üstüne gelen koyu metin
                          okunmuyordu. Seçim artık zemin değil işaret: yumuşak vurgu zemini,
                          renkli çerçeve ve sol kenarda 2 px accent çizgisi.
                        */
                        isActive
                          ? "border-primary/45 bg-accent-soft shadow-[inset_2px_0_0_var(--primary)]"
                          : "border-transparent hover:bg-muted",
                      )}
                    >
                      <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-[0.3rem] bg-muted">
                        {chapter.coverUrl ? (
                          <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.84rem] font-medium">{chapter.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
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

      {/* Telefon: vitrini değiştiren küçük kapak şeridi */}
      {lineup.length > 1 ? (
        <div className="rail gap-2 lg:hidden" aria-label="Vitrini değiştir">
          {lineup.map((chapter, chapterIndex) => (
            <button
              key={chapter.id}
              type="button"
              onClick={() => setIndex(chapterIndex)}
              aria-pressed={chapterIndex === index}
              className={cn(
                "press flex min-w-0 flex-1 items-center gap-2 rounded-lg border p-1.5 text-left",
                chapterIndex === index
                  ? "border-primary/45 bg-accent-soft shadow-[inset_2px_0_0_var(--primary)]"
                  : "border-border bg-card",
              )}
            >
              <span className="relative aspect-[2/3] w-7 shrink-0 overflow-hidden rounded-[0.25rem] bg-muted">
                {chapter.coverUrl ? (
                  <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="28px" className="object-cover" />
                ) : null}
              </span>
              <span className="line-clamp-2 text-[0.7rem] font-medium leading-tight">{chapter.title}</span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
