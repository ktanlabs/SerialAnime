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
  const [showAll, setShowAll] = useState(false);

  const model = useMemo(() => {
    if (!isClient) return null;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = Date.parse(nowIso);
    const dayKeys = Array.from({ length: 7 }, (_, i) => localDayKey(new Date(now + i * DAY_MS).toISOString(), timeZone));
    const groups = new Map(groupAiringByLocalDay(entries, timeZone).map((day) => [day.dayKey, day.entries]));
    return { dayKeys, groups };
  }, [isClient, entries, nowIso]);

  if (!model) {
    return <div className="h-64 skeleton rounded-xl" role="status" aria-label="Takvim hazırlanıyor" />;
  }

  const [todayKey, tomorrowKey] = [model.dayKeys[0] as string, model.dayKeys[1] as string];
  const activeKey = selected && model.dayKeys.includes(selected) ? selected : todayKey;
  const activeEntries = model.groups.get(activeKey) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Saatler bulunduğun dilime göre.</p>
        <div className="flex items-center gap-0.5 rounded-lg bg-muted/50 p-0.5 ring-1 ring-foreground/8" role="group" aria-label="Takvim görünümü">
          {[
            { id: false, label: "Gün gün" },
            { id: true, label: "Tüm hafta" },
          ].map((option) => (
            <button
              key={String(option.id)}
              type="button"
              aria-pressed={showAll === option.id}
              onClick={() => setShowAll(option.id)}
              className={cn(
                "press rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                showAll === option.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {showAll ? (
        <div className="flex flex-col gap-4">
          {model.dayKeys.map((key) => {
            const label = dayLabel(key, todayKey, tomorrowKey);
            const dayEntries = model.groups.get(key) ?? [];
            return (
              <section key={key} aria-label={`${label.top} ${label.bottom}`} className="flex flex-col gap-2">
                <header className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1.5">
                  <h3 className="text-sm font-semibold">
                    {label.top}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">{label.bottom}</span>
                  </h3>
                  <span className="text-xs tabular-nums text-muted-foreground">{dayEntries.length} yayın</span>
                </header>
                <AiringList
                  entries={dayEntries}
                  emptyText="Bu gün için kayıtlı yayın yok."
                />
              </section>
            );
          })}
        </div>
      ) : (
        <>
      <div
        role="tablist"
        aria-label="Gün seç"
        className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-7 sm:gap-1.5"
      >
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
                "press flex min-w-[4.5rem] shrink-0 snap-start flex-col items-center gap-0.5 rounded-lg border px-2 py-2.5 sm:min-w-0",
                active
                  ? "border-primary bg-accent-soft text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
              )}
            >
              <span className={cn("text-[0.7rem] font-medium capitalize", active && "text-primary")}>{label.top}</span>
              <span className="text-sm font-semibold tabular-nums">{label.bottom}</span>
              <span
                className={cn(
                  "mt-1 flex items-center gap-1 text-[0.65rem] tabular-nums",
                  count > 0 ? (active ? "text-primary" : "text-foreground") : "text-muted-foreground/60",
                )}
              >
                <span
                  className={cn("size-1 rounded-full", count > 0 ? "bg-current" : "bg-input")}
                  aria-hidden="true"
                />
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-live="polite" key={activeKey} className="rise-in">
        <AiringList entries={activeEntries} emptyText="Bu gün için kayıtlı yayın yok." />
      </div>
        </>
      )}
    </div>
  );
}
