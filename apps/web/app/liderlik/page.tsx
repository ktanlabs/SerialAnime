import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Trophy } from "lucide-react";
import { formatXp, levelFromXp } from "@serialanime/shared";
import { Avatar, EmptyState, Page, PageHeader, TabsNav } from "@/components/ui/kit";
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

const MEDALS = ["Altın", "Gümüş", "Bronz"] as const;

function displayNameOf(entry: LeaderboardEntry): string {
  return entry.displayName ?? entry.username ?? "İzleyici";
}

/** Podyum: ilk üç sıra tek bakışta. Kutu yerine yüzey tonu ve tipografi ölçeği kullanılır. */
function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3" aria-label="İlk üç sıra">
      {entries.map((entry, index) => {
        const name = displayNameOf(entry);
        const level = levelFromXp(entry.level).level;
        const inner = (
          <>
            <span className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {index === 0 ? <Crown className="size-3.5 text-primary" aria-hidden="true" /> : null}
              {index + 1}. sıra · {MEDALS[index]}
            </span>
            <Avatar name={name} src={entry.image} size="lg" className={cn(index === 0 && "size-[4.25rem]")} />
            <span className="flex min-w-0 flex-col items-center gap-0.5">
              <span className="max-w-full truncate text-[0.95rem] font-semibold tracking-[-0.02em]">
                {name}
                {entry.isViewer ? <span className="ml-1.5 text-[0.68rem] font-medium text-primary">sen</span> : null}
              </span>
              <span className="text-[0.68rem] text-muted-foreground">Seviye {level}</span>
            </span>
            <span className="mt-auto flex flex-col items-center gap-0.5">
              <span className="text-xl font-semibold tabular-nums tracking-[-0.02em]">{formatXp(entry.periodXp)}</span>
              <span className="text-[0.62rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">XP</span>
            </span>
          </>
        );

        const className = cn(
          "flex h-full flex-col items-center gap-2 rounded-2xl p-4 text-center ring-1",
          index === 0
            ? "bg-primary/10 ring-primary/25 sm:py-5"
            : "bg-muted/40 ring-foreground/8",
          entry.isViewer && index !== 0 && "ring-primary/30",
        );

        return (
          <li key={entry.userId} className="min-w-0">
            {entry.username ? (
              <Link href={`/u/${entry.username}`} className={cn(className, "press block transition-colors hover:bg-muted/60")}>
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

/** Liderlik tablosu — XP yalnızca sunucuda yazıldığı için sıralama istemciden değiştirilemez. */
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
      <PageHeader
        eyebrow="Topluluk"
        title="Liderlik"
        description={`${activePeriod.hint}. Bölüm izledikçe, görev tamamladıkça yükselirsin.`}
      />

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
            <Link
              href="/anime"
              className="press inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground"
            >
              Kataloğa göz at
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Podium entries={top} />

          {viewerOutside ? (
            <div className="rounded-xl bg-primary/10 ring-1 ring-primary/25">
              <p className="px-3.5 pt-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-primary">
                Senin sıran
              </p>
              <LeaderboardRow entry={viewerOutside} />
            </div>
          ) : null}

          {rest.length > 0 ? (
            <section aria-label="Sıralamanın devamı" className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h2 className="text-sm font-semibold">4. sıradan sonrası</h2>
                <p className="text-xs text-muted-foreground">İlk 50</p>
              </div>
              <ol className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/25">
                {rest.map((entry) => (
                  <li key={entry.userId}>
                    <LeaderboardRow entry={entry} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <p className="text-xs leading-relaxed text-muted-foreground">
            {formatXp(board?.participants ?? 0)} kişi bu dönemde XP kazandı. Sıralama yalnızca kazanılan
            XP&apos;ye göre; aynı bölümü tekrar izlemek yeni XP vermez.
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
        "flex items-center gap-3 px-3 py-2.5 transition-colors sm:px-3.5",
        entry.isViewer ? "bg-primary/8" : profileHref ? "hover:bg-muted/60" : "",
      )}
    >
      <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
        {entry.rank}
      </span>

      <Avatar name={name} src={entry.image} size="sm" />

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {name}
          {entry.isViewer ? <span className="ml-1.5 text-[0.68rem] font-medium text-primary">sen</span> : null}
        </span>
        <span className="block truncate text-[0.68rem] text-muted-foreground">
          Seviye {level}
          {entry.username && entry.username !== name ? ` · @${entry.username}` : ""}
        </span>
      </span>

      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold tabular-nums">{formatXp(entry.periodXp)}</span>
        <span className="text-[0.62rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">XP</span>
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
