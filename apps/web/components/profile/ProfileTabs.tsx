"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/core/cn";

export interface ProfileTabItem {
  id: string;
  label: string;
  count?: number | null;
  content: ReactNode;
}

/**
 * Profil sekmeleri — anime sayfasındaki bölüm şeridinin aynısı.
 *
 * Tek seferde tek bölüm görünür; sayfa aşağı atlamaz. Akordeon yoktur:
 * başlıklar tek satırda durur, içerik altta açılır.
 */
export function ProfileTabs({
  items,
  initial,
}: {
  items: ProfileTabItem[];
  initial?: string;
}) {
  const [active, setActive] = useState(initial ?? items[0]?.id ?? "");
  const current = items.find((item) => item.id === active) ?? items[0];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div
        role="tablist"
        aria-label="Profil bölümleri"
        className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`profil-tab-${item.id}`}
            aria-selected={item.id === current?.id}
            aria-controls={`profil-panel-${item.id}`}
            onClick={() => setActive(item.id)}
            className="chip h-9 flex-none"
          >
            {item.label}
            {typeof item.count === "number" && item.count > 0 ? (
              <span className={cn("tabular-nums", item.id === current?.id ? "opacity-80" : "text-muted-foreground")}>
                {item.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {current ? (
        <div
          role="tabpanel"
          id={`profil-panel-${current.id}`}
          aria-labelledby={`profil-tab-${current.id}`}
          className="min-w-0 animate-rise-in"
        >
          {current.content}
        </div>
      ) : null}
    </div>
  );
}
