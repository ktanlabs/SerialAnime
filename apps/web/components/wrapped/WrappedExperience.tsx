"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, LockKeyhole, Play, Sparkles } from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
import { WEEKDAY_LABELS_TR } from "@/lib/engagement/wrapped-shared";
import { WrappedCountdown } from "@/components/wrapped/WrappedCountdown";
import { WrappedStory } from "@/components/wrapped/WrappedStory";
import { ButtonLink, Callout, Panel, SectionHeader } from "@/components/ui/kit";
import type { WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

interface WrappedState {
  periodKey: string;
  isOpen: boolean;
  opensAt: string;
  closesAt: string;
  msUntilOpen: number;
  msRemaining: number;
  signedIn: boolean;
  summary: WrappedSummaryDto | null;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; data: WrappedState };

export function WrappedExperience() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [storyOpen, setStoryOpen] = useState(false);

  const fetchState = useCallback(async (): Promise<LoadState> => {
    try {
      const response = await fetch("/api/wrapped/current", { cache: "no-store" });
      if (!response.ok) throw new Error();
      return { status: "ready", data: (await response.json()) as WrappedState };
    } catch {
      return { status: "error" };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchState]);

  const load = useCallback(() => {
    void fetchState().then(setState);
  }, [fetchState]);

  if (state.status === "loading") {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]" role="status" aria-label="Wrapped hazırlanıyor">
        <div className="skeleton h-64 rounded-surface" />
        <div className="skeleton h-64 rounded-surface" />
      </div>
    );
  }

  if (state.status === "error") {
    return <Callout tone="danger">Wrapped yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  const { data } = state;
  const month = monthLabelTr(data.periodKey);

  if (!data.isOpen) {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Panel className="flex flex-col gap-5">
          <div>
            <p className="kicker flex items-center gap-2">
              <LockKeyhole className="size-3.5" aria-hidden="true" />
              Kilitli
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">{month} Wrapped</h2>
          </div>
          <WrappedCountdown periodKey={data.periodKey} opensAt={data.opensAt} onReached={() => void load()} />
          {!data.signedIn ? (
            <div className="flex flex-wrap items-center gap-2 rounded-control border bg-secondary px-3.5 py-3">
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                Açıldığında özetini görmek için giriş yapman gerekiyor.
              </p>
              <ButtonLink href="/giris?next=/wrapped" size="sm">
                Giriş yap
              </ButtonLink>
            </div>
          ) : null}
        </Panel>

        <Panel className="flex flex-col gap-2.5">
          <SectionHeader title="Nasıl çalışır?" eyebrow="Bilgi" />
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li>Wrapped her ayın son 7 gününde açılır ve o anki ayı özetler.</li>
            <li>Bir bölümü %80&apos;ine kadar izlemek özete eklenir.</li>
            <li>Bittiğinde tüm istatistikleri PNG olarak indirebilirsin.</li>
          </ul>
          <Link href="/anime" className="mt-1 w-fit rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            Anime kataloğuna git →
          </Link>
        </Panel>
      </div>
    );
  }

  if (!data.signedIn) {
    return (
      <Panel className="flex flex-col gap-3">
        <SectionHeader title="Wrapped açıldı" eyebrow={month} />
        <p className="text-sm leading-relaxed text-muted-foreground">
          Bu ayın penceresi açık. Kendi özetini görmek için giriş yap; izleme kayıtların seni bekliyor.
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/giris?next=/wrapped" size="sm">
            Giriş yap
          </ButtonLink>
          <ButtonLink href="/kayit?next=/wrapped" size="sm" variant="secondary">
            Hesap oluştur
          </ButtonLink>
        </div>
      </Panel>
    );
  }

  if (!data.summary) {
    return (
      <Panel className="flex flex-col gap-3">
        <SectionHeader title="Bu ay için özet yok" eyebrow={month} />
        <p className="text-sm leading-relaxed text-muted-foreground">
          Bu ay tamamlanmış bölüm kaydın olmadığı için Wrapped oluşmadı. Bir bölümü %80&apos;ine kadar izlediğinde özet
          hemen güncellenir.
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/anime" size="sm">
            İzlemeye başla
          </ButtonLink>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center rounded-control border bg-secondary px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            Yenile
          </button>
        </div>
      </Panel>
    );
  }

  const { summary } = data;
  const daysLeft = Math.max(1, Math.ceil(data.msRemaining / 86_400_000));
  const elapsedDays = Math.max(1, new Date().getDate());
  const dailyAverage = (summary.episodesWatched / elapsedDays).toFixed(1).replace(".", ",");
  const weekdayLabel =
    summary.mostActiveWeekday === null ? null : WEEKDAY_LABELS_TR[summary.mostActiveWeekday] ?? null;

  return (
    <>
      <div className="overflow-hidden rounded-surface border bg-card shadow-surface">
        <div className="relative flex flex-col gap-6 p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -left-24 -top-24 size-72 rounded-full bg-primary/12 blur-3xl" />
            <div className="absolute -bottom-28 -right-16 size-80 rounded-full bg-mikan/10 blur-3xl" />
          </div>

          <div className="relative">
            <p className="kicker flex items-center gap-2">
              <Sparkles className="size-3.5" aria-hidden="true" />
              SerialAnime
            </p>
            <h2 className="mt-2 text-3xl font-semibold leading-tight tracking-[-0.03em] text-balance sm:text-4xl">
              {month} Wrapped
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Bu ayın özeti hazır. Tam ekran sunumda {SLIDES_HINT}
            </p>
          </div>

          <dl className="relative grid grid-cols-3 gap-2">
            <HeroStat label="Bölüm" value={String(summary.episodesWatched)} />
            <HeroStat label="Saat" value={String(summary.hoursWatched).replace(".", ",")} />
            <HeroStat label="XP" value={formatXp(summary.xpEarned)} />
          </dl>

          {/* Ay içi türetilmiş kırıntılar: özetin kendi alanlarından, ek veri istemeden. */}
          <ul className="relative flex flex-wrap gap-1.5 text-[0.72rem] font-medium">
            <li className="inline-flex items-center gap-1.5 rounded-item border bg-secondary px-2.5 py-1 text-muted-foreground">
              Günde ortalama
              <span className="font-bold tabular-nums text-foreground">{dailyAverage} bölüm</span>
            </li>
            {summary.topGenre ? (
              <li className="inline-flex items-center gap-1.5 rounded-item border border-primary/25 bg-primary/10 px-2.5 py-1 text-primary">
                Favori tür
                <span className="font-bold">{summary.topGenre}</span>
              </li>
            ) : null}
            {weekdayLabel ? (
              <li className="inline-flex items-center gap-1.5 rounded-item border bg-secondary px-2.5 py-1 text-muted-foreground">
                En aktif gün
                <span className="font-bold text-foreground">{weekdayLabel}</span>
              </li>
            ) : null}
          </ul>

          <div className="relative flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Play className="size-4" aria-hidden="true" />
              Wrapped&apos;ı aç
            </button>
            <a
              href={`/api/wrapped/${data.periodKey}/card?indir=1`}
              download={`serialanime-wrapped-${data.periodKey}.png`}
              className="inline-flex h-11 items-center gap-2 rounded-control border bg-secondary px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download className="size-4" aria-hidden="true" />
              PNG indir
            </a>
            <span className="ml-auto text-xs font-semibold text-muted-foreground">Ay bitmesine {daysLeft} gün</span>
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Wrapped ayın son 7 gününde açılır; ay bittiğinde son hâli korunur. Özet yalnızca sana görünür, istersen{" "}
        <Link href="/ayarlar?bolum=wrapped" className="font-semibold text-primary hover:underline">
          ayarlardan
        </Link>{" "}
        profilde herkese açık gösterebilirsin.
      </p>

      {storyOpen ? <WrappedStory summary={summary} onClose={() => setStoryOpen(false)} /> : null}
    </>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-control border bg-secondary px-3 py-2.5">
      <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold leading-tight tabular-nums">{value}</dd>
    </div>
  );
}

const SLIDES_HINT = "bölüm sayın, izleme süren, favori türün ve serilerin adım adım açılıyor.";
