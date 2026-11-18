"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Play, QrCode, Star, Tv } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

export interface TvCard {
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  score: number | null;
}

export interface TvRow {
  title: string;
  hint?: string;
  items: TvCard[];
}

export interface TvHero extends TvCard {
  synopsis?: string | null;
}

/**
 * TV görünümü (istemci).
 *
 * Kumanda ile gezinme: yön tuşları geometriye göre en yakın odağa geçer (satır satır
 * değil, ekrandaki konuma göre), Enter bağlantıyı açar. Odaklanan içerik QR panelinde
 * görünür; telefonla taranınca aynı anime telefonda açılır.
 *
 * Sayfa kabuğu gizlendiği için burada kendi tam ekran düzeni ve üst şeridi kurulur.
 */
export function TvApp({ hero, rows }: { hero: TvHero | null; rows: TvRow[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [focusPath, setFocusPath] = useState(hero ? `/anime/${hero.slug}` : "/tv");
  const [clock, setClock] = useState("");

  // Saat: hidrasyon farkı olmasın diye yalnızca istemcide, dakikada bir.
  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Açılışta ilk eylem odaklanır: kumandayla hemen "İzle"ye basılabilir.
  useEffect(() => {
    const first = rootRef.current?.querySelector<HTMLElement>("[data-tv-focus]");
    first?.focus({ preventScroll: true });
  }, []);

  // Yön tuşlarıyla odak taşıma.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    function onKeyDown(event: KeyboardEvent) {
      const key = event.key;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown") {
        return;
      }
      const nodes = Array.from(root!.querySelectorAll<HTMLElement>("[data-tv-focus]"));
      if (nodes.length === 0) return;

      const active = document.activeElement as HTMLElement | null;
      const current = active && nodes.includes(active) ? active : null;
      if (!current) {
        event.preventDefault();
        nodes[0]?.focus({ preventScroll: true });
        return;
      }

      event.preventDefault();
      const from = current.getBoundingClientRect();
      const cx = from.left + from.width / 2;
      const cy = from.top + from.height / 2;
      const horizontal = key === "ArrowLeft" || key === "ArrowRight";

      let best: { element: HTMLElement; score: number } | null = null;
      for (const node of nodes) {
        if (node === current) continue;
        const rect = node.getBoundingClientRect();
        const nx = rect.left + rect.width / 2;
        const ny = rect.top + rect.height / 2;
        const along =
          key === "ArrowRight" ? nx - cx : key === "ArrowLeft" ? cx - nx : key === "ArrowDown" ? ny - cy : cy - ny;
        // Hedef yönde değilse atla (çok hafif eğime izin ver).
        if (along < 6) continue;
        const across = horizontal ? Math.abs(ny - cy) : Math.abs(nx - cx);
        const score = along + across * 2.5;
        if (!best || score < best.score) best = { element: node, score };
      }

      if (!best) return;
      best.element.focus({ preventScroll: true });
      best.element.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div ref={rootRef} className="min-h-dvh bg-[#070b14] text-white selection:bg-primary/40">
      {/* Üst şerit: marka, saat, siteye dönüş. */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-[#070b14]/90 px-5 py-3 backdrop-blur sm:px-8">
        <BrandMark className="size-9" title="" />
        <div className="min-w-0">
          <p className="text-sm font-extrabold tracking-[-0.02em]">
            Serial<span className="text-sakura">Anime</span>
          </p>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-white/40">TV görünümü</p>
        </div>
        <span className="ml-auto hidden text-sm font-semibold tabular-nums text-white/50 sm:block">{clock}</span>
        <Link
          href="/tv/esle"
          data-tv-focus
          onFocus={() => setFocusPath("/tv/esle")}
          className="press inline-flex h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white/80 outline-none hover:bg-white/15 hover:text-white focus-visible:ring-4 focus-visible:ring-primary/60"
        >
          <QrCode className="size-3.5" aria-hidden="true" />
          Telefonla giriş
        </Link>
        <Link
          href="/"
          data-tv-focus
          onFocus={() => setFocusPath("/tv")}
          className="press inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/70 outline-none hover:text-white focus-visible:ring-4 focus-visible:ring-primary/60"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Siteye dön
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-5 pb-16 pt-6 sm:px-8">
        {/* Vitrin + QR: TV'de büyük tipografi, sağda telefon köprüsü. */}
        <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
          {hero ? (
            <section
              aria-label="Öne çıkan"
              className="relative isolate flex min-h-[19rem] flex-col justify-end overflow-hidden rounded-3xl border border-white/10 p-6 sm:p-9"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 opacity-45"
                style={hero.coverColor ? { background: `radial-gradient(120% 120% at 80% 0%, ${hero.coverColor}, #070b14 70%)` } : undefined}
              />
              {hero.coverUrl ? (
                <Image
                  src={hero.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  priority
                  sizes="(min-width: 1024px) 900px, 100vw"
                  className="-z-10 object-cover object-[center_20%] opacity-25"
                />
              ) : null}
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#070b14] via-[#070b14]/60 to-transparent" />

              <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-white/70">
                <Tv className="size-3.5" aria-hidden="true" />
                Öne çıkan
              </p>
              <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-5xl">
                {hero.title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
                {hero.score ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-white/90">
                    <Star className="size-4 fill-current text-mikan" aria-hidden="true" />
                    {hero.score.toFixed(1)}
                  </span>
                ) : null}
                {[hero.format, hero.episodes ? `${hero.episodes} bölüm` : null, hero.seasonYear ? String(hero.seasonYear) : null]
                  .filter(Boolean)
                  .map((part) => (
                    <span key={String(part)} className="inline-flex items-center gap-3">
                      <span aria-hidden="true" className="size-1 rounded-full bg-white/25" />
                      {part}
                    </span>
                  ))}
              </div>
              {hero.synopsis ? (
                <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/60">{hero.synopsis.replace(/<[^>]*>/g, "")}</p>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={`/anime/${hero.slug}/bolum/1`}
                  data-tv-focus
                  onFocus={() => setFocusPath(`/anime/${hero.slug}`)}
                  className="press inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-4 focus-visible:ring-primary/60"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  İzle
                </Link>
                <Link
                  href={`/anime/${hero.slug}`}
                  data-tv-focus
                  onFocus={() => setFocusPath(`/anime/${hero.slug}`)}
                  className="press inline-flex h-12 items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white/85 outline-none hover:bg-white/10 focus-visible:ring-4 focus-visible:ring-primary/60"
                >
                  Detay
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </section>
          ) : (
            <section className="grid min-h-[19rem] place-items-center rounded-3xl border border-white/10 bg-white/5 p-6 text-center">
              <p className="text-lg font-semibold text-white/70">Katalog hazırlanıyor. Birazdan tekrar dene.</p>
            </section>
          )}

          {/* Telefon köprüsü: odaklanan içerik burada QR'a dönüşür. */}
          <aside
            aria-label="Telefonla aç"
            className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-white/10 bg-white p-5 text-center text-slate-900"
          >
            <p className="inline-flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-slate-500">
              <QrCode className="size-3.5" aria-hidden="true" />
              Telefonunda aç
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG QR, optimize edilmez */}
            <img
              src={`/api/tv/qr?path=${encodeURIComponent(focusPath)}`}
              alt="Telefonla taranacak QR kod"
              width={320}
              height={320}
              className="size-40 rounded-lg bg-white sm:size-44"
            />
            <p className="max-w-[15rem] text-xs leading-relaxed text-slate-500">
              Kamerayı QR'a tut; odaklanan sayfa telefonunda açılır. Yön tuşlarıyla gez, Enter ile seç.
            </p>
          </aside>
        </div>

        {/* Raflar */}
        <div className="mt-9 flex flex-col gap-9">
          {rows.map((row) => (
            <section key={row.title} aria-label={row.title} className="flex flex-col gap-3">
              <header className="flex items-baseline justify-between gap-3">
                <h2 className="text-xl font-bold tracking-[-0.02em] sm:text-2xl">{row.title}</h2>
                {row.hint ? <p className="hidden text-xs font-semibold text-white/40 sm:block">{row.hint}</p> : null}
              </header>
              <div className="no-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
                {row.items.map((item) => (
                  <Link
                    key={`${row.title}-${item.slug}`}
                    href={`/anime/${item.slug}`}
                    data-tv-focus
                    onFocus={() => setFocusPath(`/anime/${item.slug}`)}
                    className={cn(
                      "press group w-[9.5rem] shrink-0 snap-start outline-none sm:w-[11rem]",
                      "rounded-2xl focus-visible:ring-4 focus-visible:ring-primary/70",
                    )}
                  >
                    <span
                      className="relative block aspect-[2/3] overflow-hidden rounded-2xl bg-white/10 ring-1 ring-white/10 transition-transform duration-200 group-focus-visible:scale-[1.04] group-hover:scale-[1.03]"
                      style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                    >
                      {item.coverUrl ? (
                        <Image src={item.coverUrl} alt="" fill unoptimized sizes="176px" className="object-cover" />
                      ) : null}
                      {item.score ? (
                        <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[0.65rem] font-bold text-white backdrop-blur">
                          <Star className="size-2.5 fill-current text-mikan" aria-hidden="true" />
                          {item.score.toFixed(1)}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-2 block truncate text-sm font-semibold text-white/90">{item.title}</span>
                    <span className="block truncate text-[0.7rem] text-white/40">
                      {[item.format, item.episodes ? `${item.episodes} bölüm` : null, item.seasonYear].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-white/30">
          Yön tuşları: gez · Enter: aç · QR: telefonunda devam et
        </p>
      </main>
    </div>
  );
}
