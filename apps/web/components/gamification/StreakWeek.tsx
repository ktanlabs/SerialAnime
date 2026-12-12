import { Check } from "lucide-react";
import type { StreakDay } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

/**
 * Yedi günlük seri takvimi — ana sayfa kartı, karşılama ve başarım merkezi aynı görünümü kullanır.
 * Gün durumu sunucudan hazır gelir (`Europe/Istanbul`); bu bileşen yalnızca çizer.
 */
export function StreakWeek({ week, className }: { week: StreakDay[]; className?: string }) {
  return (
    <ol className={cn("flex items-stretch gap-1.5", className)} aria-label="Son yedi gün">
      {week.map((day) => {
        const label = day.today
          ? day.active
            ? "Bugün, izlendi"
            : "Bugün, henüz izlenmedi"
          : day.active
            ? `${day.weekday}, izlendi`
            : `${day.weekday}, izlenmedi`;

        return (
          <li key={day.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span
              aria-hidden="true"
              className={cn(
                "truncate text-[0.58rem] font-semibold tracking-tight",
                day.today ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {day.today ? "Bugün" : day.weekday}
            </span>
            <span
              title={label}
              aria-hidden="true"
              className={cn(
                "grid h-8 w-full place-items-center rounded-control text-[0.7rem] font-bold tabular-nums transition-colors",
                day.active
                  ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                  : "bg-muted/70 text-muted-foreground/70",
                day.today && (day.active ? "ring-1 ring-orange-500/60" : "ring-1 ring-border"),
              )}
            >
              {day.active ? <Check className="size-3.5" strokeWidth={3} /> : Number(day.day.slice(-2))}
            </span>
            <span className="sr-only">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
