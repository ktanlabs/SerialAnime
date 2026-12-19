"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Coins, Sparkles, Trophy, X } from "lucide-react";
import { formatXp } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";
import { QUEST_CHECK_EVENT } from "@/lib/core/quest-events";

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
 * Tamamlanan görevleri anında kutlar.
 *
 * Sayfa geçişlerinde ve görünürlükte yoklanır; ayrıca görev üreten bir işlem (yorum, gönderi,
 * bölüm ilerlemesi, liste) başarıyla bitince `requestQuestCheck()` olayı ile beklemeden kontrol
 * edilir. Kuyruk varsa tek kart gösterilir ve sıradaki görev otomatik gelir.
 */
export function QuestCelebration() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id ?? null;
  const [queue, setQueue] = useState<CompletedQuest[]>([]);
  const lastCheck = useRef(0);

  const check = useCallback(async (force: boolean) => {
    if (!userId) return;
    const now = Date.now();
    if (!force && now - lastCheck.current < 700) return;
    lastCheck.current = now;
    try {
      const response = await fetch("/api/quests", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { quests?: CompletedQuest[] };
      const completed = (data.quests ?? []).filter((quest) => quest.completed);
      if (completed.length === 0) return;

      const raw = window.localStorage.getItem(SEEN_KEY);
      if (raw === null && !force) {
        // İlk ziyaret: geçmiş tamamlananlar için kutlama gösterilmez.
        window.localStorage.setItem(SEEN_KEY, JSON.stringify(completed.map((quest) => quest.id)));
        return;
      }

      let seen: string[] = [];
      try {
        seen = raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        seen = [];
      }
      const seenSet = new Set(seen);
      const fresh = completed.filter((quest) => !seenSet.has(quest.id));
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(completed.map((quest) => quest.id)));
      if (fresh.length > 0) {
        setQueue((current) => [
          ...current,
          ...fresh.filter((quest) => !current.some((existing) => existing.id === quest.id)),
        ]);
      }
    } catch {
      // Bir sonraki kontrol tekrar dener.
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const timer = window.setTimeout(() => void check(false), 900);
    return () => window.clearTimeout(timer);
  }, [pathname, check, userId]);

  useEffect(() => {
    if (!userId) return;
    const onQuestCheck = () => void check(true);
    window.addEventListener(QUEST_CHECK_EVENT, onQuestCheck);
    return () => window.removeEventListener(QUEST_CHECK_EVENT, onQuestCheck);
  }, [check, userId]);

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
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.75rem)] z-[70] flex justify-center px-3 md:bottom-6 md:inset-x-auto md:right-6 md:px-0"
    >
      <div className="animate-pop-in pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-surface border border-primary/35 bg-popover/95 shadow-float backdrop-blur-md">
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(140deg,color-mix(in_oklab,var(--primary)_16%,var(--popover)),transparent_60%)]"
        />
        <div className="relative flex items-start gap-3 p-3.5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-surface bg-primary text-primary-foreground shadow-surface"
            aria-hidden="true"
          >
            <Trophy className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-primary">
              <Sparkles className="size-3" aria-hidden="true" />
              Görev tamamlandı
            </p>
            <p className="mt-0.5 text-[0.92rem] font-bold leading-snug">{quest.title}</p>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-6 items-center gap-1 rounded-item bg-primary/10 px-2 text-[0.7rem] font-semibold tabular-nums text-primary">
                <Sparkles className="size-3" aria-hidden="true" />+{formatXp(quest.rewardXp)} XP
              </span>
              <span className="inline-flex h-6 items-center gap-1 rounded-item bg-mikan/15 px-2 text-[0.7rem] font-semibold tabular-nums text-mikan">
                <Coins className="size-3" aria-hidden="true" />+{formatXp(quest.rewardCredits)} Sakura
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setQueue((current) => current.slice(1))}
            aria-label="Kutlamayı kapat"
            className="press grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {queue.length > 1 ? (
          <p className="relative border-t border-border/60 px-3.5 py-1.5 text-[0.66rem] font-medium text-muted-foreground">
            {queue.length} yeni görev kutlanıyor
          </p>
        ) : null}
      </div>
    </div>
  );
}
