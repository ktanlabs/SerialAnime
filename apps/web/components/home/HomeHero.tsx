import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Layers, Play, Sparkles, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";

interface HomeHeroProps {
  /** Trend sırasına göre vitrin kayıtları; ilki büyük afiş olur. */
  items: SpotlightData[];
  /** Girişli kullanıcıya selamlama; yoksa nötr başlık gösterilir. */
  greeting?: string | null;
}

/**
 * Ana sayfa vitrini: ilk trend kaydı büyük afiş, yanındaki iki kayıt ikincil kart.
 * Görsel tek bir `next/image` ile (LCP) yüklenir; okunabilirlik için üstüne gradyan örtü biner.
 */
export function HomeHero({ items, greeting }: HomeHeroProps) {
  const [featured, ...rest] = items;

  const meta = featured
    ? [labelOf(FORMAT_LABELS, featured.format), featured.seasonYear, featured.episodes ? `${featured.episodes} bölüm` : null]
        .filter(Boolean)
        .join(" · ")
    : "";
  const score = featured?.averageScore ? (featured.averageScore / 20).toFixed(1) : null;
  const genres = (featured?.genres ?? []).slice(0, 3);

  return (
    <section aria-label="Öne çıkan anime" className="rise-in">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface-2 shadow-card">
        {featured?.bannerUrl || featured?.coverUrl ? (
          <Image
            src={(featured.bannerUrl ?? featured.coverUrl) as string}
            alt=""
            fill
            priority
            unoptimized
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="-z-10 scale-105 object-cover object-[center_20%] opacity-80"
          />
        ) : (
          <div className="accent-gradient absolute inset-0 -z-10" aria-hidden="true" />
        )}
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,oklch(0.11_0.02_275/0.96),oklch(0.11_0.02_275/0.72)_45%,oklch(0.11_0.02_275/0.28))]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.11_0.02_275/0.86),transparent_65%)]"
          aria-hidden="true"
        />

        <div className="flex min-h-[23rem] flex-col justify-end gap-5 p-5 sm:min-h-[26rem] sm:p-8 lg:min-h-[29rem]">
          <div className="flex items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-white/70">
                <Sparkles className="size-3.5 text-white/80" aria-hidden="true" />
                {greeting ?? "Bu hafta trend"}
              </p>

              <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.05] tracking-[-0.02em] text-white sm:text-[2.6rem] lg:text-[3.1rem]">
                {featured ? featured.title : "Anime günlüğün ve topluluğun"}
              </h1>

              {featured ? (
                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-white/75 sm:line-clamp-2">
                  {featured.synopsis
                    ?.replace(/<[^>]*>/g, "")
                    .replace(/\s+/g, " ")
                    .slice(0, 190) ??
                    "Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet ve toplulukla aynı anda izle."}
                </p>
              ) : (
                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-white/75">
                  İzlediklerini kaydet, arkadaşlarınla paylaş ve yeni sezonu kaçırma.
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/85">
                {meta ? <span className="rounded-full bg-white/12 px-2.5 py-1 backdrop-blur-sm">{meta}</span> : null}
                {score ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 backdrop-blur-sm">
                    <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                    {score}
                  </span>
                ) : null}
                {genres.map((genre) => (
                  <span key={genre} className="rounded-full bg-white/12 px-2.5 py-1 backdrop-blur-sm">
                    {labelOf(GENRE_LABELS, genre)}
                  </span>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {featured ? (
                  <>
                    <Link
                      href={`/anime/${featured.slug}`}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black shadow-float transition-transform active:scale-[0.98]"
                    >
                      <Play className="size-4 fill-current" aria-hidden="true" />
                      İzle
                    </Link>
                    <Link
                      href="/anime"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                    >
                      Kataloğa göz at
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/kayit"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black shadow-float"
                  >
                    Ücretsiz katıl
                  </Link>
                )}
              </div>
            </div>

            {rest.length > 0 ? (
              <ul className="hidden w-64 shrink-0 flex-col gap-2 lg:flex">
                {rest.map((item, index) => (
                  <li key={item.id}>
                    <Link
                      href={`/anime/${item.slug}`}
                      className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-white/15 bg-black/35 p-2 backdrop-blur-md transition-colors hover:border-white/35 hover:bg-black/50"
                    >
                      <span className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.4rem)] bg-white/10">
                        {item.coverUrl ? (
                          <Image src={item.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-wide text-white/55">
                          {index === 0 ? <Sparkles className="size-3" aria-hidden="true" /> : null}
                          Sırada {index + 2}
                        </span>
                        <span className="mt-0.5 block truncate text-[0.82rem] font-semibold text-white">{item.title}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-[0.7rem] text-white/60">
                          {item.episodes ? (
                            <span className="inline-flex items-center gap-1">
                              <Layers className="size-3" aria-hidden="true" />
                              {item.episodes}
                            </span>
                          ) : null}
                          {item.seasonYear ? (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="size-3" aria-hidden="true" />
                              {item.seasonYear}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
