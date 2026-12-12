import Link from "next/link";
import { ChevronRight, Sparkles, Target, Trophy } from "lucide-react";
import { formatXp } from "@serialanime/shared";
import { listQuestsForUser } from "@/lib/engagement/gamification";

/**
 * Ana sayfada günün hedefi: ilk tamamlanmamış günlük görev ilerlemesiyle gösterilir.
 * Veri sunucuda hazırlanır; istemciye ek istek gitmez.
 */
export async function DailyQuestCard({ userId }: { userId: string }) {
  const quests = await listQuestsForUser(userId).catch(() => []);
  const daily = quests.filter((quest) => quest.kind === "daily");
  if (daily.length === 0) return null;

  const done = daily.filter((quest) => quest.completed).length;
  const next = daily.find((quest) => !quest.completed) ?? daily[daily.length - 1];
  if (!next) return null;

  const percent = Math.min(Math.round((next.progress / next.target) * 100), 100);
  const allDone = done === daily.length;

  return (
    <Link
      href="/gorevler"
      className="press group flex items-center gap-3 rounded-surface border bg-card p-(--card-pad) shadow-surface transition-colors hover:border-foreground/25"
    >
      <span
        className={allDone ? "grid size-10 shrink-0 place-items-center rounded-control bg-success/15 text-success" : "grid size-10 shrink-0 place-items-center rounded-control bg-primary/12 text-primary"}
        aria-hidden="true"
      >
        {allDone ? <Trophy className="size-5" /> : <Target className="size-5" />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-muted-foreground">
          <Sparkles className="size-3 text-primary" aria-hidden="true" />
          {allDone ? "Günlük hedefler tamam" : `Günlük hedef · ${done}/${daily.length}`}
        </span>
        <span className="mt-0.5 block truncate text-sm font-semibold">
          {allDone ? "Yeni hedefler yarın açılacak" : next.title}
        </span>
        <span className="mt-1.5 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <span
              className={allDone ? "block h-full rounded-full bg-success" : "block h-full rounded-full bg-primary"}
              style={{ width: `${allDone ? 100 : percent}%` }}
            />
          </span>
          <span className="shrink-0 text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
            {allDone ? "+Sakura" : `${next.progress}/${next.target}`}
          </span>
        </span>
      </span>

      <span className="hidden shrink-0 text-right text-xs font-semibold text-muted-foreground sm:block">
        +{formatXp(next.rewardXp)} XP
        <ChevronRight className="ml-auto mt-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
