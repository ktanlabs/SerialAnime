"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Clock3, Flame, Palette, Sparkles, Star, Tag, Wand2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
import { WrappedStory } from "@/components/wrapped/WrappedStory";
import { ButtonLink, Callout, Panel, SectionHeader } from "@/components/ui/kit";
import { demoWrapped } from "@/lib/engagement/wrapped-demo";
import { WEEKDAY_LABELS_TR, type WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

interface WrappedViewProps {
  periodKey: string;
  /** İçinde bulunulan ay ise "devam ediyor" notu gösterilir. */
  isCurrentMonth?: boolean;
  /** Giriş yapmadan örnek sunumu göster (tanıtım/deneme). */
  forceDemo?: boolean;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "empty" } | { status: "ready"; summary: WrappedSummaryDto };

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="size-3.5 text-accent" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-0.5 font-display text-base font-bold leading-tight tabular-nums">{value}</dd>
    </div>
  );
}

export function WrappedView({ periodKey, isCurrentMonth = false, forceDemo = false }: WrappedViewProps) {
  const [state, setState] = useState<LoadState>(forceDemo ? { status: "empty" } : { status: "loading" });
  const [showDemo, setShowDemo] = useState(forceDemo);

  useEffect(() => {
    if (forceDemo) return;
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
  }, [periodKey, forceDemo]);

  if (state.status === "loading") {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]" role="status" aria-label="Wrapped hazırlanıyor">
        <div className="mx-auto w-full max-w-[26rem] animate-pulse rounded-[28px] bg-surface-2 lg:mx-0" style={{ aspectRatio: "9 / 15.5" }} />
        <div className="h-48 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
      </div>
    );
  }

  if (state.status === "error") {
    return <Callout tone="danger">Wrapped yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  if (state.status === "empty") {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        {showDemo ? (
          <WrappedStory summary={demoWrapped(periodKey)} isDemo onExitDemo={() => setShowDemo(false)} />
        ) : (
          <Panel className="flex flex-col gap-3">
            <SectionHeader title="Henüz özet yok" eyebrow="Wrapped" />
            <p className="text-sm leading-relaxed text-muted">
              {monthLabelTr(periodKey)} için tamamlanmış bölüm kaydı bulunamadı. Wrapped, bir bölümü sonuna kadar
              izlediğinde (veya işaretlediğinde) otomatik oluşur; ekstra bir şey yapman gerekmez.
            </p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/anime" size="sm">
                Anime kataloğuna git
              </ButtonLink>
              <button
                type="button"
                onClick={() => setShowDemo(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
              >
                <Wand2 className="size-4" aria-hidden="true" />
                Örnek önizlemeyi gör
              </button>
            </div>
          </Panel>
        )}

        <div className="flex min-w-0 flex-col gap-3">

          <Panel className="flex flex-col gap-2.5">
            <SectionHeader title="Nasıl çalışır?" eyebrow="Bilgi" />
            <ul className="flex flex-col gap-2 text-sm text-muted">
              <li className="flex gap-2">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                Bir bölümün %80&apos;ini izlemek bölümü tamamlanmış sayar ve Wrapped&apos;a ekler.
              </li>
              <li className="flex gap-2">
                <Wand2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                Özet, ay bittiğinde bir kez hesaplanıp saklanır; sonradan değişmez.
              </li>
              <li className="flex gap-2">
                <Palette className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                İstersen{" "}
                <Link href="/ayarlar?bolum=wrapped" className="font-semibold text-accent hover:underline">
                  ayarlardan
                </Link>{" "}
                profilinde herkese açık gösterebilirsin.
              </li>
            </ul>
          </Panel>
        </div>
      </div>
    );
  }

  const { summary } = state;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
      <WrappedStory summary={summary} />

      <div className="flex min-w-0 flex-col gap-3">
        <Panel className="flex flex-col gap-3">
          <SectionHeader
            title="Sayılarla ayın"
            eyebrow={isCurrentMonth ? "Devam ediyor" : "Özet"}
            action={
              <Link href="/ayarlar?bolum=wrapped" className="text-sm font-semibold text-accent hover:underline">
                Görünürlük
              </Link>
            }
          />
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Stat label="Bölüm" value={String(summary.episodesWatched)} icon={Sparkles} />
            <Stat label="Süre" value={`${summary.hoursWatched} sa`} icon={Clock3} />
            <Stat label="Seri" value={`${summary.streakDays} gün`} icon={Flame} />
            {summary.topGenre ? <Stat label="Tür" value={summary.topGenre} icon={Tag} /> : null}
            {summary.mostActiveWeekday !== null ? (
              <Stat label="En aktif gün" value={WEEKDAY_LABELS_TR[summary.mostActiveWeekday] ?? "—"} icon={CalendarDays} />
            ) : null}
            <Stat label="XP" value={formatXp(summary.xpEarned)} icon={Star} />
          </dl>
        </Panel>

        {summary.topAnime.length > 0 ? (
          <Panel className="flex flex-col gap-3">
            <SectionHeader title="Bu ayın favorileri" eyebrow="En çok izlenen" />
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {summary.topAnime.map((anime) => (
                <li key={anime.id} className="min-w-0">
                  <Link href={`/anime/${anime.slug}`} className="group block">
                    <span
                      className="relative block aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-surface-2 ring-1 ring-line transition-shadow group-hover:ring-accent/50"
                      style={anime.coverColor ? { background: anime.coverColor } : undefined}
                    >
                      {anime.coverUrl ? (
                        <Image
                          src={anime.coverUrl}
                          alt=""
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 30vw, 120px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : null}
                    </span>
                    <span className="mt-1.5 line-clamp-2 block text-xs font-medium text-muted group-hover:text-fg">
                      {anime.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
