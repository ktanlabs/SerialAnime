"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Download,
  Flame,
  Link2,
  Share2,
  Sparkles,
  Star,
  Tag,
  X,
} from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";
import { WEEKDAY_LABELS_TR, type WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

/** Hedefe yumuşak sayaç animasyonu (slayt açıldığında bir kez çalışır). */
function useCountUp(target: number, run: boolean): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!run) return;
    let frame = 0;
    const start = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, run]);

  return value;
}

interface WrappedStoryProps {
  summary: WrappedSummaryDto;
  onClose: () => void;
}

const SLIDE_COUNT = 7;

/** Tam ekran Wrapped sunumu: kaydırma, klavye, adım çubukları ve PNG/paylaşım eylemleri. */
export function WrappedStory({ summary, onClose }: WrappedStoryProps) {
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const touchStart = useRef<number | null>(null);
  const cardUrl = `/api/wrapped/${summary.periodKey}/card`;
  const month = monthLabelTr(summary.periodKey);

  const go = useCallback((next: number) => {
    setIndex((current) => Math.min(Math.max(next < 0 ? current + next : next, 0), SLIDE_COUNT - 1));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, onClose]);

  // Arka plan kaydırmasını kilitle
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  async function share() {
    const url = `${window.location.origin}/wrapped`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${month} Wrapped — SerialAnime`, url });
        return;
      } catch {
        // İptal edildi; bağlantıyı kopyalamaya düş.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano izni yoksa sessizce geç.
    }
  }

  return (
    <div
      className="fixed inset-0 z-[95] flex flex-col bg-[#06070c]"
      role="dialog"
      aria-modal="true"
      aria-label={`${month} Wrapped`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0 truncate text-sm font-semibold text-white/70">{month} Wrapped</span>
        <div className="flex items-center gap-1">
          <a
            href={`${cardUrl}?indir=1`}
            download={`serialanime-wrapped-${summary.periodKey}.png`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-xs font-semibold text-white/80 transition-colors hover:bg-white/10"
          >
            <Download className="size-3.5" aria-hidden="true" />
            PNG
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Wrapped'ı kapat"
            className="grid size-9 place-items-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white/10"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-3 pb-4">
        <div
          className="relative h-full max-h-full w-full max-w-[26rem] overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0d14] text-white shadow-card"
          style={{ aspectRatio: "9 / 15.5", maxWidth: "min(100%, calc((100dvh - 7rem) * 9 / 15.5))" }}
          role="group"
          aria-roledescription="Wrapped sunumu"
          aria-label={`${month} Wrapped, adım ${index + 1}/${SLIDE_COUNT}`}
          onTouchStart={(event) => {
            touchStart.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            const end = event.changedTouches[0]?.clientX;
            touchStart.current = null;
            if (start === null || end === undefined) return;
            if (Math.abs(end - start) < 45) return;
            go(end < start ? index + 1 : index - 1);
          }}
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -left-16 -top-20 size-64 rounded-full bg-accent/40 blur-3xl" />
            <div className="absolute -bottom-24 -right-10 size-72 rounded-full bg-[oklch(0.7_0.18_330)]/30 blur-3xl" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgb(255_255_255/0.12),transparent_55%)]" />
          </div>

          <div className="relative z-10 flex gap-1.5 px-4 pt-4">
            {Array.from({ length: SLIDE_COUNT }).map((_, bar) => (
              <button
                key={bar}
                type="button"
                onClick={() => go(bar)}
                aria-label={`${bar + 1}. adıma git`}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
              >
                <span
                  className={cn(
                    "block h-full rounded-full bg-white transition-[width] duration-300",
                    bar <= index ? "w-full" : "w-0",
                  )}
                />
              </button>
            ))}
          </div>

          <div className="relative z-10 flex h-[calc(100%-4.5rem)] flex-col items-center justify-center px-6 text-center">
            <div
              key={index}
              className="flex w-full flex-col items-center gap-3 transition-all duration-500 ease-out starting:translate-y-4 starting:opacity-0"
            >
              {index === 0 ? <IntroSlide month={month} /> : null}
              {index === 1 ? <EpisodesSlide count={summary.episodesWatched} /> : null}
              {index === 2 ? <HoursSlide hours={summary.hoursWatched} /> : null}
              {index === 3 ? <GenreSlide genre={summary.topGenre} /> : null}
              {index === 4 ? <FavoritesSlide summary={summary} /> : null}
              {index === 5 ? <StreakSlide summary={summary} /> : null}
              {index === 6 ? <FinalSlide summary={summary} cardUrl={cardUrl} /> : null}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2 px-4 pb-4">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Önceki adım"
              className="grid size-9 place-items-center rounded-full border border-white/20 bg-white/5 backdrop-blur-sm transition-colors hover:bg-white/15 disabled:opacity-30"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>

            <span className="text-xs font-semibold tabular-nums text-white/60">
              {index + 1}/{SLIDE_COUNT}
            </span>

            {index === SLIDE_COUNT - 1 ? (
              <button
                type="button"
                onClick={() => void share()}
                aria-label="Wrapped bağlantısını paylaş"
                className="grid size-9 place-items-center rounded-full bg-white text-[#0b0d14] transition-opacity hover:opacity-90"
              >
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Sonraki adım"
                className="grid size-9 place-items-center rounded-full bg-white text-[#0b0d14] transition-opacity hover:opacity-90"
              >
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 px-4 pb-5">
        <a
          href={`${cardUrl}?indir=1`}
          download={`serialanime-wrapped-${summary.periodKey}.png`}
          aria-label="Tüm istatistikleri PNG olarak indir"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10"
        >
          <Download className="size-4" aria-hidden="true" />
          PNG indir
        </a>
        <button
          type="button"
          onClick={() => void share()}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#0b0d14] transition-opacity hover:opacity-90"
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
          {copied ? "Kopyalandı" : "Bağlantı"}
        </button>
      </div>
    </div>
  );
}

function SlideLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/55">{children}</p>;
}

function IntroSlide({ month }: { month: string }) {
  return (
    <>
      <Sparkles className="size-8 text-white/70" aria-hidden="true" />
      <SlideLabel>SerialAnime</SlideLabel>
      <p className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em]">{month}</p>
      <p className="font-display text-3xl font-bold leading-tight text-white/85">Wrapped</p>
      <p className="mt-2 max-w-[15rem] text-sm leading-relaxed text-white/65">
        Bu ay izlediklerin, en sevdiklerin ve seni en çok tutan tür.
      </p>
      <p className="mt-3 text-xs font-semibold text-white/40">Kaydır ya da ok tuşlarıyla ilerle</p>
    </>
  );
}

function EpisodesSlide({ count }: { count: number }) {
  const value = useCountUp(count, true);
  return (
    <>
      <SlideLabel>Bu ay</SlideLabel>
      <p className="font-display text-7xl font-bold tabular-nums leading-none tracking-[-0.04em]">{value}</p>
      <p className="font-display text-xl font-semibold text-white/85">bölüm tamamladın</p>
      <p className="max-w-[16rem] text-sm leading-relaxed text-white/60">
        {count >= 40
          ? "Ciddi bir tempo — bu ay ekranın epey ısındı."
          : count >= 15
            ? "İstikrarlı bir ay geçirdin."
            : "Az ama öz; her bölümün tadını çıkardın."}
      </p>
    </>
  );
}

function HoursSlide({ hours }: { hours: number }) {
  // Ondalık için sayaç 10 ile ölçeklenir (18,5 saat → 185 → 18,5).
  const value = useCountUp(Math.round(hours * 10), true) / 10;
  return (
    <>
      <SlideLabel>İzleme süresi</SlideLabel>
      <p className="font-display text-7xl font-bold tabular-nums leading-none tracking-[-0.04em]">
        {value.toFixed(1).replace(".", ",")}
      </p>
      <p className="font-display text-xl font-semibold text-white/85">saat</p>
      <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/75">
        <Clock3 className="size-3.5" aria-hidden="true" />
        {Math.floor(hours)} sa {Math.round((hours % 1) * 60)} dk
      </p>
    </>
  );
}

function GenreSlide({ genre }: { genre: string | null }) {
  return (
    <>
      <SlideLabel>Seni en çok tutan</SlideLabel>
      <Tag className="size-7 text-white/60" aria-hidden="true" />
      <p className="font-display text-4xl font-bold leading-tight tracking-[-0.02em]">{genre ?? "Henüz belirgin bir tür yok"}</p>
      <p className="max-w-[16rem] text-sm leading-relaxed text-white/60">
        {genre ? "Bu ay en çok bu türden bölüm tamamladın." : "Birkaç bölüm daha izle, türün ortaya çıksın."}
      </p>
    </>
  );
}

function FavoritesSlide({ summary }: { summary: WrappedSummaryDto }) {
  if (summary.topAnime.length === 0) {
    return (
      <>
        <SlideLabel>Favoriler</SlideLabel>
        <p className="font-display text-2xl font-bold">Bu ay favori listesi oluşmadı</p>
      </>
    );
  }

  return (
    <>
      <SlideLabel>Bu ayın favorileri</SlideLabel>
      <ul className="flex w-full items-end justify-center gap-2.5">
        {summary.topAnime.slice(0, 3).map((anime, order) => (
          <li key={anime.id} className={cn("min-w-0", order === 0 ? "w-24" : "w-20")}>
            <div
              className="relative aspect-[2/3] overflow-hidden rounded-xl ring-1 ring-white/20"
              style={anime.coverColor ? { background: anime.coverColor } : undefined}
            >
              {anime.coverUrl ? (
                <Image src={anime.coverUrl} alt="" fill unoptimized sizes="96px" className="object-cover" />
              ) : null}
            </div>
            <p className="mt-1.5 line-clamp-2 text-[0.7rem] font-medium leading-tight text-white/75">{anime.title}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function StreakSlide({ summary }: { summary: WrappedSummaryDto }) {
  const weekday = summary.mostActiveWeekday !== null ? WEEKDAY_LABELS_TR[summary.mostActiveWeekday] : null;
  return (
    <>
      <SlideLabel>Seriler</SlideLabel>
      <Flame className="size-7 text-orange-300" aria-hidden="true" />
      <p className="font-display text-6xl font-bold tabular-nums leading-none">{summary.streakDays}</p>
      <p className="font-display text-xl font-semibold text-white/85">gün üst üste</p>
      {weekday ? (
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/75">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          En aktif günün: {weekday}
        </p>
      ) : null}
    </>
  );
}

function FinalSlide({ summary, cardUrl }: { summary: WrappedSummaryDto; cardUrl: string }) {
  return (
    <>
      <SlideLabel>Kapanış</SlideLabel>
      <Star className="size-7 text-amber-300" aria-hidden="true" />
      <p className="font-display text-5xl font-bold tabular-nums leading-none">{formatXp(summary.xpEarned)}</p>
      <p className="font-display text-xl font-semibold text-white/85">XP kazandın</p>
      <p className="max-w-[16rem] text-sm leading-relaxed text-white/60">
        {summary.episodesWatched} bölüm, {summary.hoursWatched} saat ve {summary.streakDays} günlük seri.
      </p>
      <a
        href={`${cardUrl}?indir=1`}
        download={`serialanime-wrapped-${summary.periodKey}.png`}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
      >
        <Download className="size-3.5" aria-hidden="true" />
        Hepsini PNG olarak kaydet
      </a>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/45">serialanime.us.ci</p>
    </>
  );
}
