"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { formatXp, type LevelProgress } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

type LevelResponse = LevelProgress & { credits: number };
type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; data: LevelResponse };

const LEVEL_KEY = "serialanime.level";
const LEVEL_UP_MS = 8_000;

/**
 * Profildeki seviye şeridi: seviye madalyonu, XP ilerlemesi, bir sonraki seviyeye kalan XP ve
 * Sakura bakiyesi.
 *
 * Seviye atlama kutlaması: tarayıcıda son görülen seviye saklanır ve yeni seviye daha yüksekse
 * bir kez kısa bir şerit belirir. Sunucuda ek bir "kutlandı" kaydı tutulmaz; bu yalnızca görsel
 * bir hatırlatmadır, veri değiştirmez.
 */
export function LevelBar({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const dismissTimer = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/xp", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<LevelResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        try {
          const raw = window.localStorage.getItem(LEVEL_KEY);
          const previous = raw === null ? null : Number.parseInt(raw, 10);
          window.localStorage.setItem(LEVEL_KEY, String(data.level));
          if (previous !== null && Number.isFinite(previous) && data.level > previous) setLevelUp(data.level);
        } catch {
          // Depolama kapalıysa kutlama gösterilmez; seviye şeridi yine çalışır.
        }
        setState({ status: "ready", data });
      })
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (levelUp === null) return;
    dismissTimer.current = window.setTimeout(() => setLevelUp(null), LEVEL_UP_MS);
    return () => {
      if (dismissTimer.current !== null) window.clearTimeout(dismissTimer.current);
    };
  }, [levelUp]);

  if (state.status === "loading") {
    return <div className={cn("animate-pulse rounded-surface bg-muted", compact ? "h-10" : "h-16")} role="status" aria-label="Seviye yükleniyor" />;
  }
  if (state.status === "error") return null;

  const { data } = state;
  const toNext = data.nextLevelXp - data.totalXp;
  const percent = Math.round(data.progress * 100);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-surface bg-primary/12 text-base font-bold tabular-nums text-primary"
        >
          {data.level}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[0.82rem] font-semibold">Seviye {data.level}</p>
            <p className="text-[0.72rem] font-semibold tabular-nums text-muted-foreground">
              {formatXp(data.totalXp)} XP
            </p>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Seviye ${data.level} ilerlemesi`}
          >
            <div className="h-full rounded-full bg-mikan transition-[width] duration-500" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.72rem] text-muted-foreground">
        {!compact ? (
          <p>
            Sonraki seviyeye <span className="font-semibold tabular-nums text-foreground">{formatXp(toNext)} XP</span>
          </p>
        ) : (
          <span />
        )}
        <p className="font-semibold tabular-nums text-mikan-ink">{formatXp(data.credits)} Sakura</p>
      </div>

      {levelUp !== null ? (
        <p
          role="status"
          className="reward-pop inline-flex items-center gap-1.5 self-start rounded-full bg-mikan/12 px-2.5 py-1 text-[0.7rem] font-bold text-mikan-ink"
        >
          <Sparkles className="size-3" aria-hidden="true" />
          Seviye {levelUp}&apos;e yükseldin
        </p>
      ) : null}
    </div>
  );
}
