import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Trophy } from "lucide-react";
import { formatXp, levelFromXp } from "@serialanime/shared";
import { Avatar, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import { LEADERBOARD_PERIODS, listLeaderboard, parseLeaderboardPeriod, type LeaderboardEntry } from "@/lib/engagement/leaderboard";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = {
  title: "Liderlik tablosu",
  description: "Haftanın ve tüm zamanların en çok XP kazanan izleyicileri.",
};
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ donem?: string }>;
}

/** Liderlik tablosu — XP yalnızca sunucuda yazıldığı için sıralama istemciden değiştirilemez. */
export default async function LeaderboardPage({ searchParams }: PageProps) {
  const { donem } = await searchParams;
  const period = parseLeaderboardPeriod(donem);
  const user = await getSessionUser();

  const board = await listLeaderboard(period, user?.id ?? null).catch(() => null);
  const activePeriod = LEADERBOARD_PERIODS.find((item) => item.id === period) ?? LEADERBOARD_PERIODS[0]!;

  return (
    <Page className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Topluluk"
        title="Liderlik"
        description={`${activePeriod.hint}. Bölüm izledikçe, görev tamamladıkça yükselirsin.`}
      />

      <nav aria-label="Dönem" className="flex gap-1.5">
        {LEADERBOARD_PERIODS.map((item) => (
          <Link
            key={item.id}
            href={`/liderlik?donem=${item.id === "all" ? "all" : "hafta"}`}
            aria-current={item.id === period ? "page" : undefined}
            className={cn(
              "press inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-semibold transition-colors",
              item.id === period
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {!board || board.entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Tablo henüz boş"
          description="Bu dönemde XP kazanan olmadı. Bir bölüm izleyip ilk sıraya geç."
          action={
            <Link href="/anime" className="press inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground">
              Kataloğa göz at
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {board.viewer && board.viewer.rank > 50 ? (
            <div className="rounded-xl border border-primary/25 bg-accent-soft/60 p-3">
              <p className="mb-2 text-[0.7rem] font-semibold text-muted-foreground">Senin sıran</p>
              <LeaderboardRow entry={board.viewer} />
            </div>
          ) : null}

          <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {board.entries.map((entry) => (
              <li key={entry.userId}>
                <LeaderboardRow entry={entry} />
              </li>
            ))}
          </ol>

          <p className="text-xs text-muted-foreground">
            {formatXp(board.participants)} kişi bu dönemde XP kazandı. Sıralama yalnızca kazanılan XP&apos;ye göre;
            aynı bölümü tekrar izlemek yeni XP vermez.
          </p>
        </div>
      )}
    </Page>
  );
}

function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  const profileHref = entry.username ? `/u/${entry.username}` : null;
  const name = entry.displayName ?? entry.username ?? "İzleyici";
  const level = levelFromXp(entry.level).level;

  const inner = (
    <div
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 transition-colors",
        entry.isViewer ? "bg-accent-soft/40" : profileHref ? "hover:bg-muted/60" : "",
      )}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold tabular-nums",
          entry.rank === 1
            ? "bg-amber-400/20 text-amber-600 dark:text-amber-400"
            : entry.rank === 2
              ? "bg-slate-400/20 text-slate-600 dark:text-slate-300"
              : entry.rank === 3
                ? "bg-orange-700/15 text-orange-700 dark:text-orange-400"
                : "bg-muted text-muted-foreground",
        )}
      >
        {entry.rank === 1 ? <Crown className="size-4" aria-hidden="true" /> : entry.rank}
      </span>

      <Avatar name={name} src={entry.image} size="sm" />

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {name}
          {entry.isViewer ? <span className="ml-1.5 text-[0.68rem] font-medium text-primary">sen</span> : null}
        </span>
        <span className="text-[0.68rem] text-muted-foreground">
          Seviye {level}
          {entry.username && entry.username !== name ? ` · @${entry.username}` : ""}
        </span>
      </span>

      <span className="shrink-0 text-right">
        <span className="block text-sm font-bold tabular-nums">{formatXp(entry.periodXp)}</span>
        <span className="text-[0.65rem] font-medium text-muted-foreground">XP</span>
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
