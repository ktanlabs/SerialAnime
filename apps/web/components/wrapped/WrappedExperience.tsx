"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, LockKeyhole, Play, Sparkles } from "lucide-react";
import { formatXp, monthLabelTr } from "@serialanime/shared";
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
    return <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Wrapped hazırlanıyor" />;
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
            <p className="eyebrow flex items-center gap-2">
              <LockKeyhole className="size-3.5" aria-hidden="true" />
              Kilitli
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">{month} Wrapped</h2>
          </div>
          <WrappedCountdown periodKey={data.periodKey} opensAt={data.opensAt} onReached={() => void load()} />
          {!data.signedIn ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line px-3.5 py-3">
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
          <Link href="/anime" className="mt-1 text-sm font-semibold text-accent hover:underline">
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
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-fg"
          >
            Yenile
          </button>
        </div>
      </Panel>
    );
  }

  const { summary } = data;
  const daysLeft = Math.max(1, Math.ceil(data.msRemaining / 86_400_000));

  return (
    <>
      <div className="overflow-hidden rounded-[28px] border border-line bg-[#0b0d14] text-white shadow-card">
        <div className="relative flex flex-col gap-6 p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -left-24 -top-24 size-72 rounded-full bg-accent/40 blur-3xl" />
            <div className="absolute -bottom-28 -right-16 size-80 rounded-full bg-[oklch(0.7_0.18_330)]/30 blur-3xl" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgb(255_255_255/0.12),transparent_55%)]" />
          </div>

          <div className="relative">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-white/55">
              <Sparkles className="size-3.5" aria-hidden="true" />
              SerialAnime
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-4xl">
              {month} Wrapped
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/65">
              Bu ayın özeti hazır. Tam ekran sunumda {SLIDES_HINT}
            </p>
          </div>

          <dl className="relative grid grid-cols-3 gap-2">
            <HeroStat label="Bölüm" value={String(summary.episodesWatched)} />
            <HeroStat label="Saat" value={String(summary.hoursWatched).replace(".", ",")} />
            <HeroStat label="XP" value={formatXp(summary.xpEarned)} />
          </dl>

          <div className="relative flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#0b0d14] transition-opacity hover:opacity-90"
            >
              <Play className="size-4" aria-hidden="true" />
              Wrapped&apos;ı aç
            </button>
            <a
              href={`/api/wrapped/${data.periodKey}/card?indir=1`}
              download={`serialanime-wrapped-${data.periodKey}.png`}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10"
            >
              <Download className="size-4" aria-hidden="true" />
              PNG indir
            </a>
            <span className="ml-auto text-xs font-semibold text-white/50">Ay bitmesine {daysLeft} gün</span>
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Wrapped ayın son 7 gününde açılır; ay bittiğinde son hâli korunur. Özet yalnızca sana görünür, istersen{" "}
        <Link href="/ayarlar?bolum=wrapped" className="font-semibold text-accent hover:underline">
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
    <div className="rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 backdrop-blur-sm">
      <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-white/50">{label}</dt>
      <dd className="font-display text-xl font-bold leading-tight tabular-nums text-white">{value}</dd>
    </div>
  );
}

const SLIDES_HINT = "bölüm sayın, izleme süren, favori türün ve serilerin adım adım açılıyor.";
