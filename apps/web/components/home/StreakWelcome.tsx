"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Flame, Sparkles, TrendingUp, X } from "lucide-react";
import type { StreakState, StreakWelcomePayload, StreakWelcomeResponse } from "@serialanime/shared";
import { StreakWeek } from "@/components/gamification/StreakWeek";
import { cn } from "@/lib/core/cn";

/**
 * Günün ilk girişinde gösterilen seri karşılaması.
 *
 * Karşılama sunucuda gün başına BİR kez işaretlenir (`POST /api/streak/welcome`); bu yüzden aynı
 * gün ikinci sekmede, sayfa yenilemesinde ya da başka cihazda tekrar açılmaz. Bileşen kabukta
 * durur: kullanıcı hangi sayfaya girse de günün ilk açılışında bir kez görür.
 */
const STATE_COPY: Record<StreakState, { title: string; text: string }> = {
  new: { title: "Serin başlıyor", text: "Bugün bir bölüm izle, ilk günü serine ekle." },
  "at-risk": { title: "Serini koru", text: "Bugün henüz izlemedin; gün bitmeden bir bölüm aç." },
  active: { title: "Seri sürüyor", text: "Bugünü tamamladın. Yarın aynı saatte devam et." },
  broken: { title: "Yeni bir başlangıç", text: "Seri sıfırlandı ama toplam günlerin duruyor. Bugün yeniden başla." },
};

export function StreakWelcome() {
  const [welcome, setWelcome] = useState<StreakWelcomePayload | null>(null);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/streak/welcome", { method: "POST", cache: "no-store" })
      .then((response) =>
        response.ok ? (response.json() as Promise<StreakWelcomeResponse>) : Promise.reject(),
      )
      .then((data) => {
        if (alive && data.welcome) setWelcome(data.welcome);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => setWelcome(null), 140);
  }, []);

  useEffect(() => {
    if (!welcome) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [welcome, close]);

  if (!welcome) return null;

  const { summary, state, nextMilestoneIn } = welcome;
  const copy = STATE_COPY[state];
  const cyclePercent = Math.round(((7 - nextMilestoneIn) / 7) * 100);
  const gained = summary.todayActive;

  return (
    <div
      className={cn("streak-welcome-backdrop", closing && "opacity-0")}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="streak-welcome-title"
        aria-describedby="streak-welcome-text"
        className={cn("streak-welcome-card", closing && "opacity-0")}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          className="absolute right-2 top-2 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Karşılamayı kapat"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div className="relative mx-auto grid size-20 place-items-center">
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-0 rounded-full",
              gained ? "bg-orange-500/12" : "bg-muted/70",
            )}
          />
          <span
            className={cn(
              "relative grid size-14 place-items-center rounded-2xl",
              gained
                ? "bg-orange-500/18 text-orange-500 shadow-[0_10px_30px_-16px_rgb(249_115_22/0.8)]"
                : "bg-muted text-muted-foreground",
            )}
            aria-hidden="true"
          >
            <Flame className={cn("size-8", gained && "streak-flame")} />
          </span>
        </div>

        <p className="mt-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          Günün serisi
        </p>
        <h2 id="streak-welcome-title" className="mt-1 text-[1.9rem] font-extrabold leading-none tracking-[-0.03em]">
          {summary.current > 0 ? (
            <>
              {summary.current}
              <span className="ml-1 text-base font-semibold text-muted-foreground">günlük seri</span>
            </>
          ) : (
            copy.title
          )}
        </h2>

        {gained ? (
          <p className="reward-pop mx-auto mt-2 inline-flex items-center gap-1.5 rounded-full bg-orange-500/12 px-2.5 py-1 text-[0.7rem] font-bold text-orange-600 dark:text-orange-400">
            <Sparkles className="size-3" aria-hidden="true" />
            Bugünün günü serine eklendi
          </p>
        ) : (
          <p id="streak-welcome-text" className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {copy.text}
          </p>
        )}
        {gained ? (
          <p id="streak-welcome-text" className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {copy.text}
          </p>
        ) : null}

        <StreakWeek week={summary.week} className="mt-4" />

        <dl className="mt-4 flex items-stretch divide-x divide-border/60 text-center">
          <div className="flex-1 px-1">
            <dt className="text-[0.62rem] font-medium text-muted-foreground">Seri</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.current}</dd>
          </div>
          <div className="flex-1 px-1">
            <dt className="text-[0.62rem] font-medium text-muted-foreground">En uzun</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.longest}</dd>
          </div>
          <div className="flex-1 px-1">
            <dt className="text-[0.62rem] font-medium text-muted-foreground">Toplam gün</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.totalDays}</dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-col gap-1.5 text-left">
          <p className="flex items-center justify-between gap-2 text-[0.7rem] font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="size-3.5 text-primary" aria-hidden="true" />
              Haftalık ödüle
            </span>
            <span className="font-semibold tabular-nums text-foreground">{nextMilestoneIn} gün</span>
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Haftalık seri ödülü ilerlemesi"
            aria-valuenow={cyclePercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-orange-500" style={{ width: `${cyclePercent}%` }} />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={close}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Sparkles className="size-4" aria-hidden="true" />
            Devam et
          </button>
          <Link
            href="/gorevler"
            onClick={close}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <CalendarCheck className="size-4" aria-hidden="true" />
            Günün görevlerine bak
          </Link>
        </div>
      </div>
    </div>
  );
}
