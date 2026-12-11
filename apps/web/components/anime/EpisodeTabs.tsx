"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/core/cn";

type TabId = "yorumlar" | "bolumler" | "detaylar";

const TABS: { id: TabId; label: string }[] = [
  { id: "yorumlar", label: "Yorumlar" },
  { id: "bolumler", label: "Bölümler" },
  { id: "detaylar", label: "Detaylar" },
];

/**
 * Bölüm sayfasının sekmeleri: aynı anda yalnızca biri görünür.
 * Sekmeye basınca içerik başlığın altına kaydırılır; uzun sayfada arama gerekmez.
 */
export function EpisodeTabs({
  comments,
  episodes,
  details,
}: {
  comments: ReactNode;
  episodes: ReactNode;
  details: ReactNode;
}) {
  const [active, setActive] = useState<TabId>("yorumlar");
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
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`bolum-panel-${tab.id}`}
            id={`bolum-tab-${tab.id}`}
            onClick={() => select(tab.id)}
            className={cn(
              "press-flat relative -mb-px min-w-0 flex-1 border-b-2 px-2 pb-2.5 pt-1 text-[0.875rem] font-semibold transition-colors sm:flex-none sm:px-4",
              active === tab.id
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
        id={`bolum-panel-${active}`}
        role="tabpanel"
        aria-labelledby={`bolum-tab-${active}`}
        className="min-w-0 scroll-mt-[calc(var(--header-h)+0.75rem)]"
      >
        {active === "yorumlar" ? comments : active === "bolumler" ? episodes : details}
      </div>
    </div>
  );
}
