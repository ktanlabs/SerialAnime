"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Flame, Sparkles, TrendingUp, X } from "lucide-react";
import type { StreakState, StreakWelcomePayload, StreakWelcomeResponse } from "@serialanime/shared";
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

        <span
          className={cn(
            "grid size-14 place-items-center rounded-2xl",
            summary.todayActive
              ? "bg-orange-500/15 text-orange-500"
              : "bg-muted text-muted-foreground",
          )}
          aria-hidden="true"
        >
          <Flame className={cn("size-7", summary.todayActive && "streak-flame")} />
        </span>

        <p className="mt-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          Günün serisi
        </p>
        <h2 id="streak-welcome-title" className="mt-1 text-2xl font-extrabold tracking-[-0.03em]">
          {summary.current > 0 ? `${summary.current} günlük seri` : copy.title}
        </h2>
        <p id="streak-welcome-text" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {copy.text}
        </p>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-muted/60 px-2 py-2.5 text-center">
            <dt className="text-[0.65rem] font-medium text-muted-foreground">Geçmiş</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.current}</dd>
          </div>
          <div className="rounded-xl bg-muted/60 px-2 py-2.5 text-center">
            <dt className="text-[0.65rem] font-medium text-muted-foreground">En uzun</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.longest}</dd>
          </div>
          <div className="rounded-xl bg-muted/60 px-2 py-2.5 text-center">
            <dt className="text-[0.65rem] font-medium text-muted-foreground">Toplam gün</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{summary.totalDays}</dd>
          </div>
        </dl>

        <ol className="mt-4 flex items-center justify-between gap-1" aria-label="Son yedi gün">
          {summary.week.map((day) => (
            <li key={day.day} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={cn(
                  "grid h-7 w-full place-items-center rounded-md text-[0.6rem] font-bold",
                  day.active
                    ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                    : "bg-muted text-muted-foreground/60",
                  day.today && "ring-1 ring-orange-500/50",
                )}
                title={day.active ? "İzledin" : "İzlemedin"}
              >
                {day.active ? "●" : "·"}
              </span>
              <span
                className={cn(
                  "text-[0.58rem] font-medium",
                  day.today ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {day.weekday}
              </span>
            </li>
          ))}
        </ol>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.7rem] font-medium text-muted-foreground">
          <TrendingUp className="size-3.5 text-primary" aria-hidden="true" />
          Sonraki haftalık eşiğe {nextMilestoneIn} gün
        </p>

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
