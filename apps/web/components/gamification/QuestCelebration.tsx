"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, Trophy, X } from "lucide-react";
import { formatXp } from "@serialanime/shared";

const SEEN_KEY = "serialanime.quests.seen";
const TOAST_MS = 6_000;

interface CompletedQuest {
  id: string;
  title: string;
  rewardXp: number;
  rewardCredits: number;
  completed: boolean;
}

/**
 * Sayfalar arasında gezinirken tamamlanan görevleri kutlar.
 * Sunucudan itme yok: her yön değişiminde (kısa gecikmeyle) görev durumu sorulur ve
 * localStorage'daki "görülen" listesiyle karşılaştırılır — ek istek yükü yok denecek kadar az.
 */
export function QuestCelebration() {
  const pathname = usePathname();
  const [queue, setQueue] = useState<CompletedQuest[]>([]);
  const askedRef = useRef<string | null>(null);

  useEffect(() => {
    if (askedRef.current === pathname) return;
    askedRef.current = pathname;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/quests", { cache: "no-store" });
          if (!response.ok) return;
          const data = (await response.json()) as { quests?: CompletedQuest[] };
          const completed = (data.quests ?? []).filter((quest) => quest.completed);
          if (completed.length === 0) return;

          const raw = window.localStorage.getItem(SEEN_KEY);
          if (raw === null) {
            // İlk ziyaret: geçmiş tamamlananlar için kutlama gösterilmez.
            window.localStorage.setItem(SEEN_KEY, JSON.stringify(completed.map((quest) => quest.id)));
            return;
          }

          let seen: string[] = [];
          try {
            seen = JSON.parse(raw) as string[];
          } catch {
            seen = [];
          }
          const seenSet = new Set(seen);
          const fresh = completed.filter((quest) => !seenSet.has(quest.id));
          window.localStorage.setItem(SEEN_KEY, JSON.stringify(completed.map((quest) => quest.id)));
          if (!cancelled && fresh.length > 0) setQueue(fresh);
        } catch {
          /* sessizce yoksay: bir sonraki sayfada tekrar denenir */
        }
      })();
    }, 1_500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  useEffect(() => {
    if (queue.length === 0) return;
    const timer = window.setTimeout(() => setQueue((current) => current.slice(1)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [queue]);

  const quest = queue[0];
  if (!quest) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.75rem)] z-50 flex justify-center px-4 md:bottom-6"
    >
      <div className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-accent/40 bg-surface p-3.5 shadow-float">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
          <Trophy className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-accent">
            <Sparkles className="size-3" aria-hidden="true" />
            Görev tamamlandı
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold">{quest.title}</p>
          <p className="text-xs text-muted">
            +{formatXp(quest.rewardXp)} XP · +{formatXp(quest.rewardCredits)} Sakura
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQueue((current) => current.slice(1))}
          aria-label="Kutlamayı kapat"
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
