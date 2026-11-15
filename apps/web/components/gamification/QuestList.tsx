"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Check, Rocket, Sparkles, Sun, Target, Trophy, type LucideIcon } from "lucide-react";
import { formatXp, type QuestKind } from "@serialanime/shared";
import { Badge, Callout, Panel } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";

interface QuestItem {
  id: string;
  kind: QuestKind;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
}

const KIND_META: Record<QuestKind, { label: string; hint: string; icon: LucideIcon }> = {
  onboarding: { label: "Başlangıç", hint: "Bir kez tamamlanır", icon: Rocket },
  daily: { label: "Günlük", hint: "Her gün sıfırlanır", icon: Sun },
  weekly: { label: "Haftalık", hint: "Pazartesi yenilenir", icon: CalendarDays },
  seasonal: { label: "Sezonluk", hint: "Sezon boyunca geçerli", icon: Trophy },
};

const KIND_ORDER: QuestKind[] = ["daily", "weekly", "seasonal", "onboarding"];

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; quests: QuestItem[] };

const FILTERS: { id: QuestKind | "all"; label: string }[] = [
  { id: "all", label: "Tümü" },
  ...KIND_ORDER.map((kind) => ({ id: kind, label: KIND_META[kind].label })),
];

export function QuestList() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [filter, setFilter] = useState<QuestKind | "all">("all");

  useEffect(() => {
    fetch("/api/quests", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ quests: QuestItem[] }>;
      })
      .then((data) => setState({ status: "ready", quests: data.quests }))
      .catch(() => setState({ status: "error" }));
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Görevler yükleniyor">
        <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return <Callout tone="danger">Görevler yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  const quests = state.quests;
  const completed = quests.filter((quest) => quest.completed);
  const active = quests.filter((quest) => !quest.completed);
  const totalXp = completed.reduce((sum, quest) => sum + quest.rewardXp, 0);
  const totalCredits = completed.reduce((sum, quest) => sum + quest.rewardCredits, 0);
  const overallPercent = quests.length === 0 ? 0 : Math.round((completed.length / quests.length) * 100);
  const visible = filter === "all" ? quests : quests.filter((quest) => quest.kind === filter);

  return (
    <div className="flex flex-col gap-5">
      {/* Genel ilerleme */}
      <Panel padded={false} className="overflow-hidden">
        <div className="accent-gradient h-1.5 w-full" aria-hidden="true" />
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-2">
                <Target className="size-3.5" aria-hidden="true" />
                Genel ilerleme
              </p>
              <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums sm:text-4xl">
                {overallPercent}
                <span className="text-lg font-semibold text-muted-foreground">%</span>
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {completed.length}/{quests.length} görev tamamlandı · {active.length} aktif
              </p>
            </div>

            <dl className="flex items-stretch gap-0 divide-x divide-line rounded-xl border border-line bg-surface-2/50">
              <div className="px-4 py-2.5 text-center">
                <dt className="text-xs text-muted-foreground">Kazanılan XP</dt>
                <dd className="font-display text-lg font-bold tabular-nums">{formatXp(totalXp)}</dd>
              </div>
              <div className="px-4 py-2.5 text-center">
                <dt className="text-xs text-muted-foreground">Kazanılan Sakura</dt>
                <dd className="font-display text-lg font-bold tabular-nums text-mikan">{formatXp(totalCredits)}</dd>
              </div>
            </dl>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-valuenow={overallPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Genel görev ilerlemesi"
          >
            <div className="h-full rounded-full accent-gradient transition-[width]" style={{ width: `${overallPercent}%` }} />
          </div>

          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KIND_ORDER.map((kind) => {
              const items = quests.filter((quest) => quest.kind === kind);
              if (items.length === 0) return null;
              const done = items.filter((quest) => quest.completed).length;
              const Icon = KIND_META[kind].icon;
              return (
                <li key={kind} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent" aria-hidden="true">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-muted-foreground">{KIND_META[kind].label}</span>
                    <span className="block text-sm font-bold tabular-nums">
                      {done}
                      <span className="text-xs font-semibold text-muted-foreground">/{items.length}</span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </Panel>

      {active.length === 0 ? (
        <Callout tone="success" icon={Check}>
          Bugünlük her şeyi tamamladın. Yarın yeni günlük görevler açılacak.
        </Callout>
      ) : null}

      {/* Tür süzgeci */}
      <div role="tablist" aria-label="Görev türü" className="rail -mx-3 gap-2 px-3 sm:-mx-5 sm:px-5">
        {FILTERS.map((item) => {
          const count = item.id === "all" ? quests.length : quests.filter((quest) => quest.kind === item.id).length;
          if (count === 0) return null;
          const selected = filter === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => setFilter(item.id)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                selected ? "bg-accent text-accent-fg shadow-sm" : "border border-line bg-surface text-muted-foreground hover:text-fg",
              )}
            >
              {item.label}
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-dashed border-line px-4 py-6 text-center text-sm text-muted-foreground">
          Bu türde şu an görev yok.
        </p>
      ) : null}

      {/* Tür bazlı bölümler */}
      {KIND_ORDER.map((kind) => {
        const items = visible.filter((quest) => quest.kind === kind);
        if (items.length === 0) return null;
        const Icon = KIND_META[kind].icon;
        return (
          <section key={kind} aria-label={KIND_META[kind].label} className="flex flex-col gap-3">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold tracking-tight sm:text-lg">
                <Icon className="size-4 text-accent" aria-hidden="true" />
                {KIND_META[kind].label}
                <span className="text-xs font-semibold text-muted-foreground">{items.length}</span>
              </h2>
              <p className="text-xs text-muted-foreground">{KIND_META[kind].hint}</p>
            </header>

            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((quest) => {
                const percent = Math.min(Math.round((quest.progress / quest.target) * 100), 100);
                return (
                  <li
                    key={quest.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-[var(--radius-card)] border p-4 shadow-sm transition-colors",
                      quest.completed ? "border-success/35 bg-success/[0.06]" : "border-line bg-surface",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold leading-snug">{quest.title}</p>
                          {quest.completed ? <Badge tone="success">Tamam</Badge> : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{quest.description}</p>
                      </div>
                      {quest.completed ? (
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success text-white" aria-hidden="true">
                          <Check className="size-3.5" />
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-bold tabular-nums text-muted-foreground">{percent}%</span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${quest.title} ilerlemesi`}
                      >
                        <div
                          className={cn("h-full rounded-full transition-[width]", quest.completed ? "bg-success" : "bg-accent")}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                        {quest.progress}/{quest.target}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-1 text-xs font-semibold text-accent">
                        <Sparkles className="size-3" aria-hidden="true" />
                        {formatXp(quest.rewardXp)} XP
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-mikan/12 px-2 py-1 text-xs font-semibold text-mikan">
                        {formatXp(quest.rewardCredits)} Sakura
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
