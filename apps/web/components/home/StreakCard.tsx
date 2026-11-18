import { Flame } from "lucide-react";
import { getStreakSummary, type StreakSummary } from "@/lib/engagement/streak";
import { cn } from "@/lib/core/cn";

/**
 * Anime Streak kartı: ardışık izleme günlerini gösterir. Veri sunucuda hazırlanır; haftalık
 * noktalar site saat dilimine (Europe/Istanbul) göre işaretlenir, yani istemci saatini
 * değiştirmek görünümü değiştirmez.
 */
export async function StreakCard({ userId }: { userId: string }) {
  const summary = await getStreakSummary(userId).catch(() => null);
  if (!summary) return null;
  return <StreakCardView summary={summary} />;
}

function StreakCardView({ summary }: { summary: StreakSummary }) {
  const { current, longest, week, todayActive, atRisk } = summary;
  const message = todayActive
    ? "Bugün tamam — seri devam ediyor."
    : atRisk
      ? "Seriyi koru: bugün henüz bölüm izlemedin."
      : current === 0
        ? "Yeni seri: bugün bir bölüm izle."
        : "Bugün izlersen seri sürer.";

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
            <span className="ml-1.5 font-medium text-muted-foreground">· en iyi {longest}</span>
          </p>
        </div>
      </header>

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
