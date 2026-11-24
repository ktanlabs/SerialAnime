import Link from "next/link";
import { ChevronRight, Flame } from "lucide-react";
import { getStreakSummary, type StreakSummary } from "@/lib/engagement/streak";
import { streakMilestoneIn, streakState } from "@serialanime/shared";
import { StreakWeek } from "@/components/gamification/StreakWeek";
import { cn } from "@/lib/core/cn";

/**
 * Anime Streak kartı — günlük seri, haftalık takvim ve bir sonraki eşik.
 *
 * Duolingo'daki "ateş" fikrinden ilham alır ama madalyon yerine serinin kendisini büyütür:
 * sayı öne çıkar, yedi günlük şerit bugünü işaretler, kırılma riski ayrı bir satırda söylenir.
 * Veri sunucuda hazırlanır; haftalık noktalar site saat dilimine (Europe/Istanbul) göre
 * işaretlenir, yani istemci saatini değiştirmek görünümü değiştirmez.
 */
export async function StreakCard({ userId }: { userId: string }) {
  const summary = await getStreakSummary(userId).catch(() => null);
  if (!summary) return null;
  return <StreakCardView summary={summary} />;
}

function StreakCardView({ summary }: { summary: StreakSummary }) {
  const { current, longest, week, todayActive } = summary;
  const state = streakState(summary);
  const toMilestone = streakMilestoneIn(current);
  const cyclePercent = Math.round(((7 - toMilestone) / 7) * 100);

  const message =
    state === "active"
      ? "Bugün tamam — seri devam ediyor."
      : state === "at-risk"
        ? "Seriyi koru: bugün henüz bölüm izlemedin."
        : state === "broken"
          ? "Seri sıfırlandı; bugün izlersen yeniden başlar."
          : "Yeni seri: bugün bir bölüm izle.";

  return (
    <section aria-label="Anime serin" className="flex flex-col gap-3.5 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
      <header className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl",
            todayActive ? "bg-orange-500/15 text-orange-500" : "bg-muted text-muted-foreground",
          )}
          aria-hidden="true"
        >
          <Flame className={cn("size-6", todayActive && "streak-flame")} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.7rem] font-semibold text-muted-foreground">Anime serisi</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-[1.6rem] font-bold leading-none tabular-nums tracking-[-0.03em]">
              {current}
            </span>
            <span className="text-[0.78rem] font-medium text-muted-foreground">
              {current > 0 ? "gün" : "seri yok"}
            </span>
          </p>
        </div>
        <p className="shrink-0 text-right text-[0.68rem] leading-tight text-muted-foreground">
          En uzun
          <span className="mt-0.5 block text-sm font-bold tabular-nums text-foreground">{longest}</span>
        </p>
      </header>

      <StreakWeek week={week} />

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-[0.7rem]">
          <span className="font-medium text-muted-foreground">Haftalık ödüle</span>
          <span className="font-semibold tabular-nums">{toMilestone} gün</span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Haftalık seri ödülü ilerlemesi"
          aria-valuenow={cyclePercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn("h-full rounded-full transition-[width]", todayActive ? "bg-orange-500" : "bg-orange-500/50")}
            style={{ width: `${cyclePercent}%` }}
          />
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-2">
        <p
          className={cn(
            "text-[0.72rem] leading-snug",
            state === "at-risk" ? "font-medium text-orange-600 dark:text-orange-400" : "text-muted-foreground",
          )}
        >
          {message}
        </p>
        <Link
          href="/basarimlar"
          className="press -m-1 inline-flex shrink-0 items-center gap-0.5 rounded-md p-1 text-[0.72rem] font-semibold text-primary hover:underline"
        >
          Başarımlar
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
