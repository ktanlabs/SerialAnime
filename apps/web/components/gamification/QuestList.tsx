"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { formatXp, type QuestKind } from "@serialanime/shared";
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

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; quests: QuestItem[] };

export function QuestList() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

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
    return <div className="h-40 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Görevler yükleniyor" />;
  }
  if (state.status === "error") {
    return <p className="text-sm text-danger">Görevler yüklenemedi.</p>;
  }

  const groups: QuestKind[] = ["onboarding", "daily", "weekly", "seasonal"];

  return (
    <div className="flex flex-col gap-6">
      {groups.map((kind) => {
        const items = state.quests.filter((quest) => quest.kind === kind);
        if (items.length === 0) return null;
        return (
          <section key={kind} aria-label={KIND_LABELS[kind]}>
            <h2 className="mb-2 text-sm font-semibold text-muted">{KIND_LABELS[kind]}</h2>
            <ul className="flex flex-col gap-2">
              {items.map((quest) => (
                <li
                  key={quest.id}
                  className={cn(
                    "rounded-card border p-4",
                    quest.completed ? "border-success/40 bg-success/10" : "border-line bg-surface",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{quest.title}</p>
                      <p className="text-sm text-muted">{quest.description}</p>
                    </div>
                    {quest.completed ? (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success text-white">
                        <Check className="size-4" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className={cn("h-full rounded-full", quest.completed ? "bg-success" : "bg-accent")}
                        style={{ width: `${Math.min((quest.progress / quest.target) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {quest.progress}/{quest.target}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-muted">
                    Ödül: <span className="font-semibold text-mikan">{formatXp(quest.rewardXp)} XP</span> +{" "}
                    <span className="font-semibold text-mikan">{formatXp(quest.rewardCredits)} Kredi</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
