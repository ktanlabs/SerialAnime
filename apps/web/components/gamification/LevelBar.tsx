"use client";

import { useEffect, useState } from "react";
import { formatXp, type LevelProgress } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

type LevelResponse = LevelProgress & { credits: number };
type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; data: LevelResponse };

/** Profildeki seviye çubuğu: mevcut seviye, ilerleme, bir sonraki seviyeye kalan XP ve Kredi bakiyesi. */
export function LevelBar({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/xp", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<LevelResponse>;
      })
      .then((data) => !cancelled && setState({ status: "ready", data }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return <div className={cn("animate-pulse rounded-xl bg-surface-2", compact ? "h-10" : "h-16")} role="status" aria-label="Seviye yükleniyor" />;
  }
  if (state.status === "error") return null;

  const { data } = state;
  const toNext = data.nextLevelXp - data.totalXp;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">Seviye {data.level}</span>
        <span className="flex items-center gap-2 text-muted-foreground">
          <span>{formatXp(data.totalXp)} XP</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-mikan">{formatXp(data.credits)} Kredi</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(data.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Seviye ${data.level} ilerlemesi`}>
        <div className="h-full rounded-full bg-mikan transition-all" style={{ width: `${data.progress * 100}%` }} />
      </div>
      {!compact ? <p className="text-xs text-muted-foreground">Sonraki seviyeye {formatXp(toNext)} XP kaldı</p> : null}
    </div>
  );
}
