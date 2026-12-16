"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/core/cn";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import { RoomChat } from "@/components/player/WatchRoomPanel";

type TabId = "yorumlar" | "bolumler" | "detaylar" | "sohbet";

const BASE_TABS: { id: TabId; label: string }[] = [
  { id: "yorumlar", label: "Yorumlar" },
  { id: "bolumler", label: "Bölümler" },
  { id: "detaylar", label: "Detaylar" },
];

export function EpisodeTabs({
  comments,
  episodes,
  details,
}: {
  comments: ReactNode;
  episodes: ReactNode;
  details: ReactNode;
}) {
  const roomCtx = useWatchRoomContext();
  const room = roomCtx?.room;
  const roomActive = Boolean(room?.code);
  const tabs = roomActive
    ? [...BASE_TABS, { id: "sohbet" as const, label: "Canlı sohbet" }]
    : BASE_TABS;

  const [active, setActive] = useState<TabId>("yorumlar");
  const effectiveActive = active === "sohbet" && !roomActive ? "yorumlar" : active;
  const contentRef = useRef<HTMLDivElement>(null);

  function select(id: TabId) {
    setActive(id);
    window.requestAnimationFrame(() => {
      const top = contentRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight * 0.6) {
        contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Bölüm bölümleri" className="flex items-center gap-1 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={effectiveActive === tab.id}
            aria-controls={`bolum-panel-${tab.id}`}
            id={`bolum-tab-${tab.id}`}
            onClick={() => select(tab.id)}
            className={cn(
              "press-flat relative -mb-px min-w-0 flex-1 border-b-2 px-2 pb-2.5 pt-1 text-[0.875rem] font-semibold transition-colors sm:flex-none sm:px-4",
              effectiveActive === tab.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        ref={contentRef}
        id={`bolum-panel-${effectiveActive}`}
        role="tabpanel"
        aria-labelledby={`bolum-tab-${effectiveActive}`}
        className="min-w-0 scroll-mt-[calc(var(--header-h)+0.75rem)]"
      >
        {effectiveActive === "yorumlar"
          ? comments
          : effectiveActive === "bolumler"
            ? episodes
            : effectiveActive === "detaylar"
              ? details
              : room
                ? (
                    <div className="h-[26rem] overflow-hidden rounded-surface border border-border bg-[#101014] text-white">
                      <RoomChat room={room} disabled={!room.room?.chatEnabled} />
                    </div>
                  )
                : null}
      </div>
    </div>
  );
}