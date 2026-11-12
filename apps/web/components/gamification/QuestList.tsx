"use client";

import { useEffect, useState } from "react";
import { Check, Flame, Gift, Target } from "lucide-react";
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

const KIND_LABELS: Record<QuestKind, string> = {
  onboarding: "Başlangıç",
  daily: "Günlük",
  weekly: "Haftalık",
  seasonal: "Sezonluk",
};

const KIND_HINTS: Record<QuestKind, string> = {
  onboarding: "Bir kez tamamlanır, hesabını açarken yol gösterir.",
  daily: "Her gün sıfırlanır — günü kaçırmamak için seri yap.",
  weekly: "Hafta başında yenilenir, daha büyük ödül verir.",
  seasonal: "Sezon boyunca geçerli uzun soluklu hedefler.",
};

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; quests: QuestItem[] };

const FILTERS: { id: QuestKind | "all"; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "daily", label: "Günlük" },
  { id: "weekly", label: "Haftalık" },
  { id: "seasonal", label: "Sezonluk" },
  { id: "onboarding", label: "Başlangıç" },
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
    return <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Görevler yükleniyor" />;
  }
  if (state.status === "error") {
    return <Callout tone="danger">Görevler yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  const visible = filter === "all" ? state.quests : state.quests.filter((quest) => quest.kind === filter);
  const groups: QuestKind[] = ["daily", "weekly", "seasonal", "onboarding"];
  const completed = state.quests.filter((quest) => quest.completed);
  const totalXp = completed.reduce((sum, quest) => sum + quest.rewardXp, 0);
  const totalCredits = completed.reduce((sum, quest) => sum + quest.rewardCredits, 0);
  const overallPercent = state.quests.length === 0 ? 0 : Math.round((completed.length / state.quests.length) * 100);
  const active = state.quests.filter((quest) => !quest.completed);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-3 gap-2.5">
        <Panel padded={false} className="p-3.5 text-center sm:p-4">
          <span className="mx-auto grid size-8 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
            <Target className="size-4" />
          </span>
          <p className="mt-2 font-display text-xl font-bold tabular-nums">
            {completed.length}
            <span className="text-sm font-semibold text-muted">/{state.quests.length}</span>
          </p>
          <p className="text-xs text-muted">tamamlandı</p>
        </Panel>
        <Panel padded={false} className="p-3.5 text-center sm:p-4">
          <span className="mx-auto grid size-8 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
            <Gift className="size-4" />
          </span>
          <p className="mt-2 font-display text-xl font-bold tabular-nums">{formatXp(totalXp)}</p>
          <p className="text-xs text-muted">XP kazanıldı</p>
        </Panel>
        <Panel padded={false} className="p-3.5 text-center sm:p-4">
          <span className="mx-auto grid size-8 place-items-center rounded-full bg-success/15 text-success" aria-hidden="true">
            <Flame className="size-4" />
          </span>
          <p className="mt-2 font-display text-xl font-bold tabular-nums">{formatXp(totalCredits)}</p>
          <p className="text-xs text-muted">Sakura kazanıldı</p>
        </Panel>
      </div>

      <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Genel ilerleme</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {overallPercent}
              <span className="text-base font-semibold text-muted">%</span>
            </p>
          </div>
          <p className="text-xs text-muted">
            {completed.length}/{state.quests.length} görev · {active.length} aktif
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${overallPercent}%` }} />
        </div>
      </div>

      <div role="tablist" aria-label="Görev türü" className="no-scrollbar flex gap-2 overflow-x-auto">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={cn(
              "h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold transition-colors",
              filter === item.id
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-muted hover:text-fg",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {active.length === 0 ? (
        <Callout tone="success" icon={Check}>
          Bugünlük her şeyi tamamladın. Yarın yeni günlük görevler açılacak.
        </Callout>
      ) : null}

      {groups.map((kind) => {
        const items = visible.filter((quest) => quest.kind === kind);
        if (items.length === 0) return null;
        return (
          <section key={kind} aria-label={KIND_LABELS[kind]} className="flex flex-col gap-2">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-base font-bold tracking-tight">{KIND_LABELS[kind]}</h2>
              <p className="text-xs text-muted">{KIND_HINTS[kind]}</p>
            </header>
            <ul className="flex flex-col gap-2">
              {items.map((quest) => {
                const percent = Math.min(Math.round((quest.progress / quest.target) * 100), 100);
                return (
                  <li
                    key={quest.id}
                    className={cn(
                      "rounded-[var(--radius-card)] border p-4 shadow-sm transition-colors",
                      quest.completed ? "border-success/40 bg-success/[0.07]" : "border-line bg-surface",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold leading-snug">{quest.title}</p>
                          {quest.completed ? <Badge tone="success">tamam</Badge> : <Badge>{percent}%</Badge>}
                        </div>
                        <p className="mt-0.5 text-sm text-muted">{quest.description}</p>
                      </div>
                      {quest.completed ? (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success text-white" aria-hidden="true">
                          <Check className="size-4" />
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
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
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">
                        {quest.progress}/{quest.target}
                      </span>
                    </div>

                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Gift className="size-3.5 text-mikan" aria-hidden="true" />
                        <span className="font-semibold text-mikan">{formatXp(quest.rewardXp)} XP</span>
                      </span>
                      <span className="font-semibold text-mikan">{formatXp(quest.rewardCredits)} Sakura</span>
                    </p>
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
