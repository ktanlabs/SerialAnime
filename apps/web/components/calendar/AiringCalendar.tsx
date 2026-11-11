"use client";

import { useMemo, useState } from "react";
import { groupAiringByLocalDay, localDayKey, type AiringEntry } from "@serialanime/shared";
import { AiringList } from "@/components/calendar/AiringList";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

const DAY_MS = 24 * 3600 * 1000;

interface AiringCalendarProps {
  entries: AiringEntry[];
  /** Sunucunun "şimdi" anı (ISO). Hidrasyon tutarlılığı için sunucudan gelir. */
  nowIso: string;
}

function dayLabel(dayKey: string, todayKey: string, tomorrowKey: string): { top: string; bottom: string } {
  const noonUtc = new Date(`${dayKey}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" }).format(noonUtc);
  const date = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(noonUtc);
  if (dayKey === todayKey) return { top: "Bugün", bottom: date };
  if (dayKey === tomorrowKey) return { top: "Yarın", bottom: date };
  return { top: weekday, bottom: date };
}

/** Haftalık yayın takvimi: gün seçici + seçili günün yayınları (kullanıcının yerel saatiyle). */
export function AiringCalendar({ entries, nowIso }: AiringCalendarProps) {
  const isClient = useIsClient();
  const [selected, setSelected] = useState<string | null>(null);

  const model = useMemo(() => {
    if (!isClient) return null;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = Date.parse(nowIso);
    const dayKeys = Array.from({ length: 7 }, (_, i) => localDayKey(new Date(now + i * DAY_MS).toISOString(), timeZone));
    const groups = new Map(groupAiringByLocalDay(entries, timeZone).map((day) => [day.dayKey, day.entries]));
    return { dayKeys, groups };
  }, [isClient, entries, nowIso]);

  if (!model) {
    return <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Takvim hazırlanıyor" />;
  }

  const [todayKey, tomorrowKey] = [model.dayKeys[0] as string, model.dayKeys[1] as string];
  const activeKey = selected && model.dayKeys.includes(selected) ? selected : todayKey;
  const activeEntries = model.groups.get(activeKey) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Gün seç" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
        {model.dayKeys.map((key) => {
          const label = dayLabel(key, todayKey, tomorrowKey);
          const active = key === activeKey;
          const count = model.groups.get(key)?.length ?? 0;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setSelected(key)}
              className={cn(
                "flex min-w-[4.25rem] shrink-0 flex-col items-center gap-0.5 rounded-[var(--radius-card)] border px-3 py-2.5 transition-colors",
                active
                  ? "border-transparent bg-accent text-accent-fg shadow-card"
                  : "border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2",
              )}
            >
              <span className="text-xs font-semibold capitalize">{label.top}</span>
              <span className={cn("font-display text-base font-bold tabular-nums", active ? "text-accent-fg" : "text-fg")}>
                {label.bottom}
              </span>
              <span
                className={cn(
                  "mt-0.5 rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold tabular-nums",
                  active ? "bg-accent-fg/20 text-accent-fg" : count > 0 ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted",
                )}
              >
                {count} bölüm
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-live="polite">
        <AiringList entries={activeEntries} emptyText="Bu gün için kayıtlı yayın yok." />
      </div>
    </div>
  );
}
