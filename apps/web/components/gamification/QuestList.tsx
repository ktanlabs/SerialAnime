"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Check, Rocket, Sparkles, Sun, Target, Trophy, type LucideIcon } from "lucide-react";
import { formatXp, type QuestKind } from "@serialanime/shared";
import { Badge, Callout } from "@/components/ui/kit";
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

const FILTER_BASE =
  "press flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const FILTER_SELECTED = "bg-primary/10 text-primary ring-primary/25";
const FILTER_IDLE = "bg-card text-muted-foreground ring-foreground/8 hover:bg-muted/60 hover:text-foreground";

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
        <div className="h-40 animate-pulse rounded-xl bg-muted/40 ring-1 ring-foreground/8" />
        <div className="h-64 animate-pulse rounded-xl bg-muted/40 ring-1 ring-foreground/8" />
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
      {/* Genel ilerleme: tek yüzey, ince ayraçlar. */}
      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-2">
                <Target className="size-3.5" aria-hidden="true" />
                Genel ilerleme
              </p>
              <p className="mt-1 text-3xl font-bold leading-none tabular-nums sm:text-4xl">
                {overallPercent}
                <span className="text-lg font-semibold text-muted-foreground">%</span>
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {completed.length}/{quests.length} görev tamamlandı · {active.length} aktif
              </p>
            </div>

            <dl className="flex items-stretch gap-0 divide-x divide-border/60 rounded-lg bg-muted/40 ring-1 ring-foreground/8">
              <div className="px-4 py-2.5 text-center">
                <dt className="text-xs text-muted-foreground">Kazanılan XP</dt>
                <dd className="text-lg font-bold tabular-nums">{formatXp(totalXp)}</dd>
              </div>
              <div className="px-4 py-2.5 text-center">
                <dt className="text-xs text-muted-foreground">Kazanılan Sakura</dt>
                <dd className="text-lg font-bold tabular-nums text-mikan-ink">{formatXp(totalCredits)}</dd>
              </div>
            </dl>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={overallPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Genel görev ilerlemesi"
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${overallPercent}%` }} />
          </div>

          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KIND_ORDER.map((kind) => {
              const items = quests.filter((quest) => quest.kind === kind);
              if (items.length === 0) return null;
              const done = items.filter((quest) => quest.completed).length;
              const Icon = KIND_META[kind].icon;
              return (
                <li key={kind} className="flex items-center gap-2.5 rounded-lg bg-muted/40 px-3 py-2 ring-1 ring-foreground/8">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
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
      </div>

      {active.length === 0 ? (
        <Callout tone="success" icon={Check}>
          Bugünlük her şeyi tamamladın. Yarın yeni günlük görevler açılacak.
        </Callout>
      ) : null}

      {/* Tür süzgeci */}
      <div role="tablist" aria-label="Görev türü" className="rail gap-2">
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
              className={cn(FILTER_BASE, selected ? FILTER_SELECTED : FILTER_IDLE)}
            >
              {item.label}
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
          Bu türde şu an görev yok.
        </p>
      ) : null}

      {/* Tür bazlı bölümler: kart yığını değil, tek yüzeyde ayraçlı satırlar. */}
      {KIND_ORDER.map((kind) => {
        const items = visible.filter((quest) => quest.kind === kind);
        if (items.length === 0) return null;
        const Icon = KIND_META[kind].icon;
        return (
          <section key={kind} aria-label={KIND_META[kind].label} className="flex flex-col gap-2.5">
            <header className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">
                <Icon className="size-4 text-primary" aria-hidden="true" />
                {KIND_META[kind].label}
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">{items.length}</span>
              </h2>
              <p className="text-xs text-muted-foreground">{KIND_META[kind].hint}</p>
            </header>

            <ul className="overflow-hidden divide-y divide-border/60 rounded-xl bg-card ring-1 ring-foreground/10">
              {items.map((quest) => {
                const percent = Math.min(Math.round((quest.progress / quest.target) * 100), 100);
                return (
                  <li
                    key={quest.id}
                    className={cn(
                      "flex flex-col gap-2.5 p-4 transition-colors",
                      quest.completed && "bg-success/[0.05]",
                    )}
                  >
                    <div className="flex items-start gap-3">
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

                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        className="h-1.5 min-w-32 flex-1 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${quest.title} ilerlemesi`}
                      >
                        <div
                          className={cn("h-full rounded-full transition-[width]", quest.completed ? "bg-success" : "bg-primary")}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                        {quest.progress}/{quest.target}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">
                        <Sparkles className="size-3" aria-hidden="true" />
                        {formatXp(quest.rewardXp)} XP
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-mikan/12 px-1.5 py-0.5 text-xs font-semibold text-mikan-ink">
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
