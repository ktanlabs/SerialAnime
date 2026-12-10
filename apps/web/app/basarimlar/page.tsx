import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Award, Check, ChevronRight, Flame, Sparkles, Target } from "lucide-react";
import {
  BADGE_RARITY_LABELS,
  formatXp,
  levelFromXp,
  streakMilestoneIn,
  streakState,
} from "@serialanime/shared";
import { BadgeArt } from "@/components/gamification/BadgeArt";
import { StreakWeek } from "@/components/gamification/StreakWeek";
import { ButtonLink, Callout, Page, PageHeader, Section } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";
import { getBalance, listBadgeBoard, listQuestsForUser } from "@/lib/engagement/gamification";
import { getStreakSummary } from "@/lib/engagement/streak";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Başarımlar" };
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" });

/** Rozet duvarında mitik rozetler önce gelir: kazanılanlar kendi içinde yine bu sırayla dizilir. */
const RARITY_ORDER = { legendary: 3, epic: 2, rare: 1, common: 0 } as const;

/** Rozet duvarı nadirliğe göre bölümlere ayrılır; sıra mitikten yaygına doğru. */
const RARITY_GROUPS = (["legendary", "epic", "rare", "common"] as const).map((rarity) => ({
  rarity,
  label: BADGE_RARITY_LABELS[rarity],
}));

type BadgeEntry = Awaited<ReturnType<typeof listBadgeBoard>>[number];

/** Tek rozet kartı: nadirlik bölümlerinde yeniden kullanılır. */
function BadgeCard({ badge }: { badge: BadgeEntry }) {
  const percent = badge.threshold <= 1 ? 0 : Math.min(Math.round((badge.progress / badge.threshold) * 100), 100);
  return (
    <div
      className={cn(
        "flex h-full flex-col gap-3 rounded-surface border p-3.5",
        badge.earned ? "border-primary/20 bg-primary/[0.07]" : "bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        <BadgeArt symbol={badge.symbol} rarity={badge.rarity} earned={badge.earned} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-semibold">{badge.title}</p>
            <span className="shrink-0 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              {BADGE_RARITY_LABELS[badge.rarity]}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{badge.description}</p>
        </div>
      </div>

      {badge.earned ? (
        <p className="mt-auto flex items-center gap-1.5 text-[0.7rem] font-semibold text-success">
          <Check className="size-3.5" aria-hidden="true" />
          Kazanıldı
          {badge.earnedAt ? (
            <span className="font-medium text-muted-foreground">· {dateFormat.format(new Date(badge.earnedAt))}</span>
          ) : null}
        </p>
      ) : (
        <div className="mt-auto flex flex-col gap-1.5">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label={`${badge.title} ilerlemesi`}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary/60" style={{ width: `${percent}%` }} />
          </div>
          <p className="flex items-center justify-between gap-2 text-[0.68rem] font-medium text-muted-foreground">
            <span className="tabular-nums">
              {Math.min(badge.progress, badge.threshold)}/{badge.threshold}
            </span>
            <span className="font-semibold text-primary">+{formatXp(badge.rewardXp)} XP</span>
          </p>
        </div>
      )}
    </div>
  );
}

const STATE_TEXT = {
  active: "Bugün tamam, seri devam ediyor.",
  "at-risk": "Bugün henüz izlemedin — seri risk altında.",
  broken: "Seri sıfırlandı; bugün yeniden başlıyor.",
  new: "Bugün ilk gününü serine ekle.",
} as const;

export default async function AchievementsPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <Page className="gap-5 sm:gap-6">
        <PageHeader
          eyebrow="Kazan"
          title="Başarımlar"
          description="Serini, seviyeni ve rozetlerini tek yerde izle."
        />
        <SignedOutCard
          icon={Award}
          title="Başarımlar hesabına bağlı"
          description="Serin, seviyen ve kazandığın rozetler hesabında saklanır. Giriş yaptıktan sonra bu sayfa açılır."
          bullets={[
            "Her gün bir bölüm izleyerek serini büyüt.",
            "Günlük hedefleri tamamladıkça XP ve Sakura kazan.",
            "Rozetler profilde ve gönderilerinde görünür.",
          ]}
          next="/basarimlar"
        />
      </Page>
    );
  }

  const [streak, quests, badgeBoard, balance] = await Promise.all([
    getStreakSummary(user.id).catch(() => null),
    listQuestsForUser(user.id).catch(() => []),
    listBadgeBoard(user.id).catch(() => []),
    getBalance(user.id).catch(() => ({ totalXp: 0, credits: 0 })),
  ]);

  const level = levelFromXp(balance.totalXp);
  const earnedBadges = badgeBoard.filter((badge) => badge.earned);
  const daily = quests.filter((quest) => quest.kind === "daily");
  const sortedBadges = [...badgeBoard].sort((a, b) => {
    if (a.earned !== b.earned) return a.earned ? -1 : 1;
    if (RARITY_ORDER[a.rarity] !== RARITY_ORDER[b.rarity]) return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
    return a.threshold - b.threshold;
  });

  const nextBadge =
    sortedBadges
      .filter((badge) => !badge.earned)
      .sort((a, b) => b.progress / b.threshold - a.progress / a.threshold)[0] ?? null;
  const nextBadgePercent = nextBadge
    ? nextBadge.threshold <= 1
      ? 0
      : Math.min(Math.round((nextBadge.progress / nextBadge.threshold) * 100), 100)
    : 0;

  const state = streak ? streakState(streak) : "new";
  const toMilestone = streak ? streakMilestoneIn(streak.current) : 7;
  const cyclePercent = Math.round(((7 - toMilestone) / 7) * 100);
  const levelPercent = Math.round(level.progress * 100);

  const summaryTiles = [
    { label: "Seri", value: streak?.current ?? 0, hint: "gün", icon: Flame },
    { label: "Seviye", value: level.level, hint: formatXp(balance.totalXp) + " XP", icon: Sparkles },
    { label: "Rozet", value: earnedBadges.length, hint: `${badgeBoard.length} rozetten`, icon: Award },
    { label: "Sakura", value: formatXp(balance.credits), hint: "bakiye", icon: Target },
  ] as const;

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Kazan"
        title="Başarımlar"
        description="Serini koru, günlük hedeflerini tamamla; seviyeni ve rozetlerini buradan izle."
        actions={
          <ButtonLink href="/gorevler" variant="secondary" size="sm" icon={Award}>
            Görevler
          </ButtonLink>
        }
      />

      <section aria-label="Özet" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {summaryTiles.map((tile) => (
          <div key={tile.label} className="flex items-center gap-2.5 rounded-control border bg-card px-3.5 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-item bg-secondary text-primary" aria-hidden="true">
              <tile.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[0.68rem] font-medium text-muted-foreground">{tile.label}</p>
              <p className="flex items-baseline gap-1">
                <span className="text-lg font-bold tabular-nums leading-tight">{tile.value}</span>
                <span className="truncate text-[0.65rem] font-medium text-muted-foreground">{tile.hint}</span>
              </p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        {streak ? (
          <section aria-label="Anime serisi" className="flex flex-col gap-4 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="kicker flex items-center gap-1.5">
                  <Flame className="size-3.5 text-orange-500" aria-hidden="true" />
                  Anime serisi
                </p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-[2.4rem] font-bold leading-none tabular-nums tracking-[-0.04em]">
                    {streak.current}
                  </span>
                  <span className="text-[0.8rem] font-medium text-muted-foreground">günlük seri</span>
                </p>
                <p className="mt-1.5 text-[0.78rem] text-muted-foreground">{STATE_TEXT[state]}</p>
              </div>
              <span
                className={cn(
                  "grid size-14 shrink-0 place-items-center rounded-control",
                  streak.todayActive
                    ? "bg-orange-500/15 text-orange-500 shadow-[0_12px_34px_-18px_rgb(249_115_22/0.9)]"
                    : "bg-muted text-muted-foreground",
                )}
                aria-hidden="true"
              >
                <Flame className={cn("size-7", streak.todayActive && "streak-flame")} />
              </span>
            </div>

            <StreakWeek week={streak.week} />

            <dl className="flex items-stretch divide-x divide-border text-center">
              <div className="flex-1">
                <dt className="text-[0.65rem] font-medium text-muted-foreground">Seri</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums">{streak.current}</dd>
              </div>
              <div className="flex-1">
                <dt className="text-[0.65rem] font-medium text-muted-foreground">En uzun</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums">{streak.longest}</dd>
              </div>
              <div className="flex-1">
                <dt className="text-[0.65rem] font-medium text-muted-foreground">Toplam gün</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums">{streak.totalDays}</dd>
              </div>
            </dl>

            <div className="flex flex-col gap-1.5">
              <p className="flex items-center justify-between gap-2 text-[0.72rem] text-muted-foreground">
                <span>Haftalık ödüle</span>
                <span className="font-semibold tabular-nums text-foreground">{toMilestone} gün</span>
              </p>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-border"
                role="progressbar"
                aria-label="Haftalık seri ödülü ilerlemesi"
                aria-valuenow={cyclePercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-orange-500" style={{ width: `${cyclePercent}%` }} />
              </div>
            </div>

            {state === "at-risk" ? (
              <Callout tone="danger" icon={AlertTriangle}>
                Seriyi korumak için bugün bir bölüm izle. Gün, Türkiye saatine göre sıfırlanır.
              </Callout>
            ) : null}
          </section>
        ) : null}

        <section aria-label="Seviye" className="flex flex-col gap-4 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="kicker flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                Seviye
              </p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-[2.4rem] font-bold leading-none tabular-nums tracking-[-0.04em]">{level.level}</span>
                <span className="text-[0.8rem] font-medium text-muted-foreground">seviye</span>
              </p>
              <p className="mt-1.5 text-[0.78rem] text-muted-foreground">
                Sonraki seviyeye {formatXp(level.nextLevelXp - level.totalXp)} XP
              </p>
            </div>
            <span
              className="grid size-14 shrink-0 place-items-center rounded-control bg-primary/12 text-lg font-bold tabular-nums text-primary"
              aria-hidden="true"
            >
              {level.level}
            </span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label={`Seviye ${level.level} ilerlemesi`}
            aria-valuenow={levelPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-mikan transition-[width]" style={{ width: `${levelPercent}%` }} />
          </div>

          <div className="flex items-center justify-between gap-2 text-[0.72rem] text-muted-foreground">
            <span className="tabular-nums">{formatXp(level.totalXp)} XP</span>
            <span className="tabular-nums">{formatXp(level.nextLevelXp)} XP</span>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-background/50 px-3 py-2.5">
              <p className="text-[0.65rem] font-medium text-muted-foreground">Açılan rozet</p>
              <p className="mt-0.5 text-base font-bold tabular-nums">
                {earnedBadges.length}
                <span className="text-xs font-medium text-muted-foreground">/{badgeBoard.length}</span>
              </p>
            </div>
            <div className="rounded-lg bg-background/50 px-3 py-2.5">
              <p className="text-[0.65rem] font-medium text-muted-foreground">Sakura</p>
              <p className="mt-0.5 text-base font-bold tabular-nums text-mikan-ink">{formatXp(balance.credits)}</p>
            </div>
          </div>

          <Link
            href="/gorevler"
            className="press inline-flex items-center gap-0.5 self-start rounded-md text-[0.72rem] font-semibold text-primary hover:underline"
          >
            XP kazanmanın yolları
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>

      <Section
        eyebrow="Bugün"
        title="Günlük hedefler"
        action={
          <Link href="/gorevler" className="press text-sm font-medium text-primary hover:underline">
            Tüm görevler
          </Link>
        }
      >
        {daily.length === 0 ? (
          <p className="rounded-surface border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            Bugün için tanımlı günlük hedef yok.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {daily.map((quest) => {
              const percent = Math.min(Math.round((quest.progress / quest.target) * 100), 100);
              return (
                <li
                  key={quest.id}
                  className={cn(
                    "flex flex-col gap-2 rounded-surface border px-3.5 py-3 sm:flex-row sm:items-center sm:gap-4",
                    quest.completed ? "border-success/25 bg-success/[0.08]" : "bg-card",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      {quest.completed ? (
                        <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <Target className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      )}
                      <span className="truncate">{quest.title}</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{quest.description}</p>
                  </div>
                  <div className="flex items-center gap-2.5 sm:w-56">
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label={`${quest.title} ilerlemesi`}
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={cn("h-full rounded-full", quest.completed ? "bg-success" : "bg-primary")}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
                      {Math.min(quest.progress, quest.target)}/{quest.target}
                    </span>
                    <span className="shrink-0 text-[0.7rem] font-semibold text-primary">
                      +{formatXp(quest.rewardXp)} XP
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section
        eyebrow={`${earnedBadges.length}/${badgeBoard.length} açıldı`}
        title="Rozetler"
        action={
          <Link href="/ayarlar?bolum=profil" className="press text-sm font-medium text-primary hover:underline">
            Vitrine ekle
          </Link>
        }
      >
        {sortedBadges.length === 0 ? (
          <p className="rounded-surface border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            Rozet tanımları yüklenemedi. Sayfayı yenileyip tekrar dene.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {nextBadge ? (
              <div className="flex flex-col gap-3 rounded-surface border border-primary/20 bg-primary/[0.06] p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
                <BadgeArt symbol={nextBadge.symbol} rarity={nextBadge.rarity} earned={false} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="kicker">Sıradaki rozet</p>
                  <p className="text-sm font-semibold leading-snug">{nextBadge.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {nextBadge.threshold - nextBadge.progress > 0
                      ? `Hedefe ${nextBadge.threshold - nextBadge.progress} adım kaldı.`
                      : "Eşik tamam; rozet bir sonraki hesaplamada açılır."}
                  </p>
                </div>
                <div className="sm:w-48">
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-border"
                    role="progressbar"
                    aria-label={`${nextBadge.title} ilerlemesi`}
                    aria-valuenow={nextBadgePercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full rounded-full bg-primary" style={{ width: `${nextBadgePercent}%` }} />
                  </div>
                  <p className="mt-1 flex items-center justify-between gap-2 text-[0.68rem] tabular-nums text-muted-foreground">
                    <span>
                      {Math.min(nextBadge.progress, nextBadge.threshold)}/{nextBadge.threshold}
                    </span>
                    <span className="font-semibold text-primary">+{formatXp(nextBadge.rewardXp)} XP</span>
                  </p>
                </div>
              </div>
            ) : null}

            {RARITY_GROUPS.map((group) => {
              const items = sortedBadges.filter((badge) => badge.rarity === group.rarity);
              if (items.length === 0) return null;
              const earned = items.filter((badge) => badge.earned).length;
              return (
                <section key={group.rarity} aria-label={`${group.label} rozetler`} className="flex flex-col gap-2">
                  <header className="flex items-baseline justify-between gap-2 px-0.5">
                    <h3 className="text-sm font-semibold">{group.label}</h3>
                    <span className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
                      {earned}/{items.length} açıldı
                    </span>
                  </header>
                  <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((badge) => (
                      <li key={badge.id}>
                        <BadgeCard badge={badge} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </Section>
    </Page>
  );
}
