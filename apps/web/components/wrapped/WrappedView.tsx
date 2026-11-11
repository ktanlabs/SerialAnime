"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CalendarDays, Clock3, Download, Flame, Share2, Sparkles, Star, Tag } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
import { Callout, Panel } from "@/components/ui/kit";
import { WEEKDAY_LABELS_TR, type WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

interface WrappedViewProps {
  periodKey: string;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "empty" } | { status: "ready"; summary: WrappedSummaryDto };

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm">
      <dt className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="size-3.5 text-accent" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1 font-display text-lg font-bold leading-tight tabular-nums sm:text-xl">{value}</dd>
    </div>
  );
}

export function WrappedView({ periodKey }: WrappedViewProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/wrapped/${periodKey}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ summary: WrappedSummaryDto | null }>;
      })
      .then((data) => !cancelled && setState(data.summary ? { status: "ready", summary: data.summary } : { status: "empty" }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [periodKey]);

  const cardUrl = `/api/wrapped/${periodKey}/card`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `SerialAnime Wrapped — ${monthLabelTr(periodKey)}`, url: window.location.href });
        return;
      } catch {
        // İptal edilmiş olabilir; sessizce bırak.
      }
    }
  }

  if (state.status === "loading") {
    return <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Wrapped hazırlanıyor" />;
  }
  if (state.status === "error") {
    return <Callout tone="danger">Wrapped yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }
  if (state.status === "empty") {
    return (
      <Callout icon={Sparkles}>
        {monthLabelTr(periodKey)} için bir Wrapped özetin yok — bu ay hiç bölüm tamamlamamışsın.
      </Callout>
    );
  }

  const { summary } = state;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
      <div className="mx-auto flex w-full max-w-[18rem] flex-col gap-3 lg:mx-0 lg:max-w-none">
        <Panel padded={false} className="overflow-hidden">
          <div className="overflow-hidden" style={{ aspectRatio: "9 / 16" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cardUrl} alt={`${monthLabelTr(periodKey)} Wrapped kartı`} className="size-full object-cover" />
          </div>
        </Panel>
        <div className="flex gap-2">
          <a
            href={cardUrl}
            download={`serialanime-wrapped-${periodKey}.png`}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold transition-colors hover:bg-surface-2"
          >
            <Download className="size-4" aria-hidden="true" />
            İndir
          </a>
          <button
            type="button"
            onClick={() => void share()}
            className="accent-gradient flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold text-accent-fg shadow-card transition-opacity hover:opacity-95"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Paylaş
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Stat label="İzlenen bölüm" value={String(summary.episodesWatched)} icon={Sparkles} />
          <Stat label="İzleme süresi" value={`${summary.hoursWatched} saat`} icon={Clock3} />
          {summary.topGenre ? <Stat label="En çok izlenen tür" value={summary.topGenre} icon={Tag} /> : null}
          <Stat label="Seri" value={`${summary.streakDays} gün`} icon={Flame} />
          {summary.mostActiveWeekday !== null ? (
            <Stat label="En aktif gün" value={WEEKDAY_LABELS_TR[summary.mostActiveWeekday] ?? "—"} icon={CalendarDays} />
          ) : null}
          <Stat label="Kazanılan XP" value={formatXp(summary.xpEarned)} icon={Star} />
        </dl>

        {summary.topAnime.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h2 className="font-display text-base font-bold tracking-tight">Bu ayın favorileri</h2>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {summary.topAnime.map((anime) => (
                <li key={anime.id} className="min-w-0">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-surface-2 ring-1 ring-line">
                    {anime.coverUrl ? (
                      <Image src={anime.coverUrl} alt="" fill unoptimized sizes="(max-width: 640px) 30vw, 120px" className="object-cover" />
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-medium text-muted">{anime.title}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
