"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
import { WEEKDAY_LABELS_TR, type WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

interface WrappedViewProps {
  periodKey: string;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "empty" } | { status: "ready"; summary: WrappedSummaryDto };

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
    return <div className="h-96 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Wrapped hazırlanıyor" />;
  }
  if (state.status === "error") {
    return <p className="text-sm text-danger">Wrapped yüklenemedi. Sayfayı yenileyip tekrar dene.</p>;
  }
  if (state.status === "empty") {
    return (
      <p className="rounded-card border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
        {monthLabelTr(periodKey)} için bir Wrapped özetin yok — bu ay hiç bölüm tamamlamamışsın.
      </p>
    );
  }

  const { summary } = state;

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-card border border-line" style={{ aspectRatio: "9 / 16", maxWidth: 360 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cardUrl} alt={`${monthLabelTr(periodKey)} Wrapped kartı`} className="size-full object-cover" />
      </div>

      <div className="flex gap-2">
        <a
          href={cardUrl}
          download={`serialanime-wrapped-${periodKey}.png`}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 text-sm font-semibold"
        >
          <Download className="size-4" aria-hidden="true" />
          İndir
        </a>
        <button
          type="button"
          onClick={() => void share()}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-accent-fg"
        >
          <Share2 className="size-4" aria-hidden="true" />
          Paylaş
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <Stat label="İzlenen bölüm" value={String(summary.episodesWatched)} />
        <Stat label="İzleme süresi" value={`${summary.hoursWatched} saat`} />
        {summary.topGenre ? <Stat label="En çok izlenen tür" value={summary.topGenre} /> : null}
        <Stat label="Seri" value={`${summary.streakDays} gün`} />
        {summary.mostActiveWeekday !== null ? <Stat label="En aktif gün" value={WEEKDAY_LABELS_TR[summary.mostActiveWeekday] ?? "—"} /> : null}
        <Stat label="Kazanılan XP" value={formatXp(summary.xpEarned)} />
      </dl>

      {summary.topAnime.length > 0 ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">Bu ayın favorileri</h2>
          <ul className="flex gap-3">
            {summary.topAnime.map((anime) => (
              <li key={anime.id} className="w-24">
                <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface-2">
                  {anime.coverUrl ? <Image src={anime.coverUrl} alt="" fill unoptimized sizes="96px" className="object-cover" /> : null}
                </div>
                <p className="mt-1 line-clamp-2 text-xs font-medium">{anime.title}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-display text-lg font-semibold">{value}</dd>
    </div>
  );
}

