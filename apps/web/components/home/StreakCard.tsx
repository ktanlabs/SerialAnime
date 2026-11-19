import { Flame } from "lucide-react";
import { getStreakSummary, type StreakSummary } from "@/lib/engagement/streak";
import { streakState } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

/**
 * Anime Streak kartı: ardışık izleme günlerini ve toplam istatistikleri gösterir. Veri sunucuda
 * hazırlanır; haftalık noktalar site saat dilimine (Europe/Istanbul) göre işaretlenir, yani
 * istemci saatini değiştirmek görünümü değiştirmez.
 */
export async function StreakCard({ userId }: { userId: string }) {
  const summary = await getStreakSummary(userId).catch(() => null);
  if (!summary) return null;
  return <StreakCardView summary={summary} />;
}

function StreakCardView({ summary }: { summary: StreakSummary }) {
  const { current, longest, totalDays, week, todayActive } = summary;
  const state = streakState(summary);
  const message =
    state === "active"
      ? "Bugün tamam — seri devam ediyor."
      : state === "at-risk"
        ? "Seriyi koru: bugün henüz bölüm izlemedin."
        : state === "broken"
          ? "Seri sıfırlandı; bugün izlersen yeniden başlar."
          : "Yeni seri: bugün bir bölüm izle.";

  return (
    <section
      aria-label="Anime serin"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5"
    >
      <header className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-lg",
            todayActive ? "bg-orange-500/15 text-orange-500" : "bg-muted text-muted-foreground",
          )}
          aria-hidden="true"
        >
          <Flame className={cn("size-5", todayActive && "streak-flame")} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.72rem] font-semibold text-muted-foreground">Anime Streak</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">
            {current > 0 ? `${current} günlük seri` : "Seri başlamadı"}
          </p>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted/60 px-1 py-2">
          <dt className="text-[0.62rem] font-medium text-muted-foreground">Seri</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums">{current}</dd>
        </div>
        <div className="rounded-lg bg-muted/60 px-1 py-2">
          <dt className="text-[0.62rem] font-medium text-muted-foreground">En uzun</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums">{longest}</dd>
        </div>
        <div className="rounded-lg bg-muted/60 px-1 py-2">
          <dt className="text-[0.62rem] font-medium text-muted-foreground">Toplam gün</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums">{totalDays}</dd>
        </div>
      </dl>

      <ol className="flex items-end justify-between gap-1" aria-label="Son yedi gün">
        {week.map((day) => (
          <li key={day.day} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={cn(
                "grid h-7 w-full place-items-center rounded-md text-[0.62rem] font-bold transition-colors",
                day.active
                  ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                  : "bg-muted text-muted-foreground/60",
                day.today && "ring-1 ring-orange-500/50",
              )}
              title={day.active ? "İzledin" : "İzlemedin"}
            >
              {day.active ? "●" : "·"}
            </span>
            <span
              className={cn(
                "text-[0.6rem] font-medium",
                day.today ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {day.weekday}
            </span>
          </li>
        ))}
      </ol>

      <p className="text-[0.72rem] leading-relaxed text-muted-foreground">{message}</p>
    </section>
  );
}
