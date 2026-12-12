import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Flame, Medal, TrendingUp, Trophy } from "lucide-react";
import { formatXp, levelFromXp } from "@serialanime/shared";
import { Avatar, EmptyState, Page, TabsNav } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import {
  LEADERBOARD_PERIODS,
  listLeaderboard,
  parseLeaderboardPeriod,
  type LeaderboardEntry,
} from "@/lib/engagement/leaderboard";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Liderlik tablosu",
  description: "Haftanın ve tüm zamanların en çok XP kazanan izleyicileri.",
};
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ donem?: string }>;
}

function displayNameOf(entry: LeaderboardEntry): string {
  return entry.displayName ?? entry.username ?? "İzleyici";
}

const PODIUM_RANK = [
  { order: "lg:order-2", height: "", medal: "Altın", tone: "bg-mikan/15 text-mikan", accent: "border-mikan/40" },
  { order: "lg:order-1 lg:mt-4", height: "", medal: "Gümüş", tone: "bg-secondary text-foreground", accent: "border-border" },
  { order: "lg:order-3 lg:mt-8", height: "", medal: "Bronz", tone: "bg-sakura/12 text-sakura", accent: "border-border" },
] as const;

/** Podyum: birinci ortada ve daha büyük; sıra numarası ve madalya rengi taşır. */
function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <ol className="grid items-stretch gap-2.5 sm:grid-cols-3" aria-label="İlk üç sıra">
      {entries.map((entry, index) => {
        const style = PODIUM_RANK[index] ?? PODIUM_RANK[2];
        const name = displayNameOf(entry);
        const level = levelFromXp(entry.level).level;
        const first = index === 0;

        const inner = (
          <>
            <span className="flex w-full items-center justify-between gap-2">
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-item text-[0.72rem] font-bold tabular-nums",
                  style.tone,
                )}
                aria-hidden="true"
              >
                {entry.rank}
              </span>
              {first ? (
                <Crown className="size-4 text-mikan" aria-hidden="true" />
              ) : (
                <Medal className="size-3.5 text-muted-foreground" aria-hidden="true" />
              )}
            </span>

            <Avatar
              name={name}
              src={entry.image}
              size="lg"
              className={cn("mt-1", first ? "size-[4.5rem] ring-2 ring-mikan/40" : "size-14")}
            />

            <span className="flex min-w-0 flex-col items-center gap-0.5 text-center">
              <span className="max-w-full truncate text-[0.95rem] font-bold tracking-[-0.02em]">
                {name}
                {entry.isViewer ? <span className="ml-1.5 text-[0.68rem] font-semibold text-primary">sen</span> : null}
              </span>
              <span className="text-[0.68rem] text-muted-foreground">
                {style.medal} · seviye {level}
              </span>
            </span>

            <span className="mt-auto flex w-full flex-col items-center gap-0.5 border-t border-border/60 pt-2">
              <span className={cn("font-semibold tabular-nums tracking-[-0.02em]", first ? "text-2xl" : "text-xl")}>
                {formatXp(entry.periodXp)}
              </span>
              <span className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">XP</span>
            </span>
          </>
        );

        const className = cn(
          "flex h-full flex-col items-center gap-2 rounded-surface border bg-card p-4 shadow-surface",
          style.accent,
          first && "bg-[linear-gradient(160deg,color-mix(in_oklab,var(--mikan)_10%,var(--card)),var(--card))]",
          entry.isViewer && "ring-1 ring-primary/40",
          style.height,
        );

        return (
          <li key={entry.userId} className={cn("min-w-0", style.order)}>
            {entry.username ? (
              <Link href={`/u/${entry.username}`} className={cn(className, "press transition-colors hover:bg-secondary/40")}>
                {inner}
              </Link>
            ) : (
              <div className={className}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Liderlik — podyum, kendi sıran ve tablonun devamı. */
export default async function LeaderboardPage({ searchParams }: PageProps) {
  const { donem } = await searchParams;
  const period = parseLeaderboardPeriod(donem);
  const user = await getSessionUser();

  const board = await listLeaderboard(period, user?.id ?? null).catch(() => null);
  const activePeriod = LEADERBOARD_PERIODS.find((item) => item.id === period) ?? LEADERBOARD_PERIODS[0]!;
  const entries = board?.entries ?? [];
  const top = entries.slice(0, 3);
  const rest = entries.slice(3);
  const viewerOutside = board?.viewer && board.viewer.rank > entries.length ? board.viewer : null;

  return (
    <Page className="gap-5 sm:gap-6">
      <header className="relative overflow-hidden rounded-surface border bg-card px-5 py-6 shadow-surface sm:px-7 sm:py-7">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(130deg,color-mix(in_oklab,var(--mikan)_14%,var(--card)),transparent_62%)]"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker flex items-center gap-1.5">
              <TrendingUp className="size-3.5 text-primary" aria-hidden="true" />
              Topluluk
            </p>
            <h1 className="mt-1 font-secondary text-[1.9rem] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[2.5rem]">
              Liderlik
            </h1>
            <p className="mt-1.5 max-w-[56ch] text-[0.9rem] leading-relaxed text-muted-foreground">
              {activePeriod.hint}. Bölüm izledikçe ve görev tamamladıkça yükselirsin.
            </p>
          </div>
          {board?.participants ? (
            <p className="flex items-baseline gap-1.5 rounded-control border bg-background/60 px-3 py-2">
              <span className="text-lg font-bold tabular-nums">{formatXp(board.participants)}</span>
              <span className="text-xs text-muted-foreground">kişi XP kazandı</span>
            </p>
          ) : null}
        </div>
      </header>

      <TabsNav
        label="Dönem"
        items={LEADERBOARD_PERIODS.map((item) => ({
          href: item.id === "week" ? "/liderlik" : `/liderlik?donem=${item.id}`,
          label: item.label,
          active: item.id === period,
        }))}
      />

      {entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Tablo henüz boş"
          description="Bu dönemde XP kazanan olmadı. Bir bölüm izleyip ilk sıraya geç."
          action={
            <Link href="/anime" className={buttonVariants({ size: "default" })}>
              Kataloğa göz at
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Podium entries={top} />

          {viewerOutside ? (
            <section aria-label="Senin sıran" className="overflow-hidden rounded-surface border border-primary/30 bg-primary/[0.06] shadow-surface">
              <p className="flex items-center gap-1.5 border-b border-primary/20 px-3.5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">
                <Flame className="size-3.5" aria-hidden="true" />
                Senin sıran
              </p>
              <LeaderboardRow entry={viewerOutside} />
            </section>
          ) : null}

          {rest.length > 0 ? (
            <section aria-label="Sıralamanın devamı" className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="screen-head">Sıralama</h2>
                <p className="text-xs text-muted-foreground">İlk 50</p>
              </div>
              <ol className="divide-y divide-border/60 overflow-hidden rounded-surface border bg-card shadow-surface">
                {rest.map((entry) => (
                  <li key={entry.userId}>
                    <LeaderboardRow entry={entry} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <p className="text-xs leading-relaxed text-muted-foreground">
            Sıralama yalnızca kazanılan XP&apos;ye göre yapılır. Aynı bölümü tekrar izlemek yeni XP vermez.
          </p>
        </div>
      )}
    </Page>
  );
}

function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  const profileHref = entry.username ? `/u/${entry.username}` : null;
  const name = displayNameOf(entry);
  const level = levelFromXp(entry.level).level;

  const inner = (
    <div
      className={cn(
        "flex items-center gap-3 px-3.5 py-2.5 transition-colors",
        entry.isViewer ? "bg-primary/[0.06]" : profileHref ? "hover:bg-secondary/50" : "",
      )}
    >
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-item text-[0.72rem] font-bold tabular-nums",
          entry.rank <= 10 ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
        )}
      >
        {entry.rank}
      </span>

      <Avatar name={name} src={entry.image} size="sm" />

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {name}
          {entry.isViewer ? <span className="ml-1.5 text-[0.68rem] font-medium text-primary">sen</span> : null}
        </span>
        <span className="block truncate text-[0.7rem] text-muted-foreground">
          Seviye {level}
          {entry.username && entry.username !== name ? ` · @${entry.username}` : ""}
        </span>
      </span>

      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold tabular-nums">{formatXp(entry.periodXp)}</span>
        <span className="text-[0.6rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">XP</span>
      </span>
    </div>
  );

  return profileHref ? (
    <Link href={profileHref} className="press block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
