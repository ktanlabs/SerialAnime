"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { groupAiringByLocalDay, localDayKey, type AiringEntry } from "@serialanime/shared";
import { AiringList } from "@/components/calendar/AiringList";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

const DAY_MS = 24 * 3600 * 1000;
const WEEK_DAYS = 7;

const VIEW_OPTIONS = [
  { id: false, label: "Gün gün" },
  { id: true, label: "Tüm hafta" },
] as const;

const weekdayFormat = new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" });
const dayMonthFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const longDayFormat = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function dayParts(dayKey: string) {
  const noonUtc = new Date(`${dayKey}T12:00:00Z`);
  return {
    weekday: weekdayFormat.format(noonUtc),
    dayMonth: dayMonthFormat.format(noonUtc),
    long: longDayFormat.format(noonUtc),
  };
}

/** "24 – 30 Kas", ay değişiyorsa "28 Kas – 4 Ara". */
function weekRangeLabel(firstDayKey: string, lastDayKey: string): string {
  const first = new Date(`${firstDayKey}T12:00:00Z`);
  const last = new Date(`${lastDayKey}T12:00:00Z`);
  const sameMonth =
    first.getUTCMonth() === last.getUTCMonth() && first.getUTCFullYear() === last.getUTCFullYear();
  const dayOnly = new Intl.DateTimeFormat("tr-TR", { day: "numeric", timeZone: "UTC" });
  const start = sameMonth ? dayOnly.format(first) : dayMonthFormat.format(first);
  return `${start} – ${dayMonthFormat.format(last)}`;
}

interface AiringCalendarProps {
  entries: AiringEntry[];
  /** Sunucunun "şimdi" anı (ISO). Hidrasyon tutarlılığı için sunucudan gelir. */
  nowIso: string;
  /** Görüntülenen haftanın çapa anı (ISO). Verilmezse "şimdi" kullanılır. */
  anchorIso?: string;
}

/**
 * Haftalık yayın takvimi: gün sekmeleri + seçili günün yayınları (kullanıcının yerel saatiyle).
 * Gün sekmeleri roving tabindex ile klavyeden gezilir (←/→, Home/End).
 */
export function AiringCalendar({ entries, nowIso, anchorIso }: AiringCalendarProps) {
  const isClient = useIsClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const model = useMemo(() => {
    if (!isClient) return null;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const nowMs = Date.parse(nowIso);
    const anchorMs = anchorIso ? Date.parse(anchorIso) : nowMs;
    const dayKeys = Array.from({ length: WEEK_DAYS }, (_, index) =>
      localDayKey(new Date(anchorMs + index * DAY_MS).toISOString(), timeZone),
    );
    const groups = new Map(
      groupAiringByLocalDay(entries, timeZone).map((day) => [day.dayKey, day.entries] as const),
    );
    const countFor = (key: string) => groups.get(key)?.length ?? 0;
    return {
      dayKeys,
      groups,
      countFor,
      total: dayKeys.reduce((sum, key) => sum + countFor(key), 0),
      rangeLabel: weekRangeLabel(dayKeys[0] as string, dayKeys[WEEK_DAYS - 1] as string),
      todayKey: localDayKey(new Date(nowMs).toISOString(), timeZone),
      tomorrowKey: localDayKey(new Date(nowMs + DAY_MS).toISOString(), timeZone),
    };
  }, [isClient, entries, nowIso, anchorIso]);

  const activeKey = useMemo(() => {
    if (!model) return null;
    if (selected && model.dayKeys.includes(selected)) return selected;
    // Geçmiş ya da gelecek bir haftaya bakarken "bugün" yoksa dolu ilk gün açılır.
    if (model.dayKeys.includes(model.todayKey)) return model.todayKey;
    return model.dayKeys.find((key) => model.countFor(key) > 0) ?? model.dayKeys[0] ?? null;
  }, [model, selected]);

  if (!model) {
    return <div className="h-64 skeleton rounded-surface" role="status" aria-label="Takvim hazırlanıyor" />;
  }

  const activeEntries = activeKey ? (model.groups.get(activeKey) ?? []) : [];
  const activeLabel = activeKey ? dayParts(activeKey) : null;

  function selectDay(index: number) {
    const key = model?.dayKeys[index];
    if (!key) return;
    setSelected(key);
    tabRefs.current[index]?.focus();
  }

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      selectDay((index + step + WEEK_DAYS) % WEEK_DAYS);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      selectDay(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectDay(WEEK_DAYS - 1);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium tabular-nums text-foreground">{model.rangeLabel}</span>
          <span aria-hidden="true"> · </span>
          <span className="tabular-nums">{model.total}</span> yayın · saatler bulunduğun dilime göre
        </p>
        <div className="rail gap-1.5" role="group" aria-label="Takvim görünümü">
          {VIEW_OPTIONS.map((option) => (
            <button
              key={String(option.id)}
              type="button"
              aria-pressed={showAll === option.id}
              onClick={() => setShowAll(option.id)}
              className="chip"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {showAll ? (
        <div className="flex flex-col gap-4">
          {model.dayKeys.map((key) => {
            const label = dayParts(key);
            const dayEntries = model.groups.get(key) ?? [];
            const isToday = key === model.todayKey;
            return (
              <section key={key} aria-label={label.long} className="flex flex-col gap-2">
                <header className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1.5">
                  <h3 className={cn("text-sm font-semibold", isToday && "text-primary")}>
                    <span className="capitalize">{label.weekday}</span>
                    <span className="ml-2 text-xs font-normal text-muted-foreground">{label.dayMonth}</span>
                    {isToday ? (
                      <span className="ml-2 text-[0.65rem] font-medium uppercase tracking-[0.08em] text-primary">
                        Bugün
                      </span>
                    ) : null}
                  </h3>
                  <span className="text-xs tabular-nums text-muted-foreground">{dayEntries.length} yayın</span>
                </header>
                <AiringList
                  entries={dayEntries}
                  emptyText="Bu gün için kayıtlı yayın yok."
                  emptyVariant="line"
                  nowIso={nowIso}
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
            aria-orientation="horizontal"
            className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-7"
          >
            {model.dayKeys.map((key, index) => {
              const label = dayParts(key);
              const active = key === activeKey;
              const count = model.countFor(key);
              const isToday = key === model.todayKey;
              return (
                <button
                  key={key}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  role="tab"
                  type="button"
                  id={`airing-tab-${key}`}
                  aria-selected={active}
                  aria-controls="airing-day-panel"
                  aria-label={`${isToday ? "Bugün, " : ""}${label.long}, ${count} yayın`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setSelected(key)}
                  onKeyDown={(event) => handleTabKeys(event, index)}
                  className={cn(
                    "press flex min-w-[4.5rem] shrink-0 snap-start flex-col items-center gap-0.5 rounded-surface border px-2 py-2.5 sm:min-w-0",
                    active
                      ? "border-primary bg-accent-soft text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                  )}
                >
                  <span className={cn("text-[0.7rem] font-medium", active && "text-primary")}>
                    {isToday ? (
                      "Bugün"
                    ) : key === model.tomorrowKey ? (
                      "Yarın"
                    ) : (
                      <span className="capitalize">{label.weekday}</span>
                    )}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{label.dayMonth}</span>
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

          <div
            role="tabpanel"
            id="airing-day-panel"
            aria-labelledby={activeKey ? `airing-tab-${activeKey}` : undefined}
            tabIndex={-1}
            key={activeKey}
            className="rise-in flex flex-col gap-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold capitalize">
                {activeLabel?.long ?? "Gün"}
                {activeKey === model.todayKey ? (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">bugün</span>
                ) : null}
              </h3>
              <span className="text-xs tabular-nums text-muted-foreground">{activeEntries.length} yayın</span>
            </div>
            <AiringList entries={activeEntries} emptyText="Bu gün için kayıtlı yayın yok." nowIso={nowIso} />
          </div>
        </>
      )}
    </div>
  );
}
