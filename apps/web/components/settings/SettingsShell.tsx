"use client";

import { Children, isValidElement, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";

export interface SettingsSectionMeta {
  id: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
}

interface SettingsShellProps {
  sections: readonly SettingsSectionMeta[];
  /** Her biri `id` prop'u taşıyan bölüm elemanları. */
  children: ReactNode;
}

/**
 * Ayarlar düzeni: solda bölüm listesi, sağda yalnızca seçili bölüm.
 * Bölümler sunucuda render edilir, istemci sadece hangisinin görüneceğini seçer —
 * böylece tek bir sayfada onlarca form aynı anda çizilmez.
 */
export function SettingsShell({ sections, children }: SettingsShellProps) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const rendered = Children.toArray(children).filter(
    (child) => isValidElement(child) && (child.props as { id?: string }).id === active,
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <nav
        aria-label="Ayar bölümleri"
        className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-20 -mx-4 border-b border-line bg-bg/85 px-4 py-2 backdrop-blur-md sm:-mx-5 sm:px-5 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none"
      >
        <ul className="no-scrollbar flex gap-2 overflow-x-auto lg:sticky lg:top-[calc(var(--header-h)+1.25rem)] lg:flex-col lg:overflow-visible lg:rounded-[var(--radius-card)] lg:border lg:border-line lg:bg-surface lg:p-2 lg:shadow-sm">
          {sections.map((item) => {
            const selected = item.id === active;
            return (
              <li key={item.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => setActive(item.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex h-9 w-full items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors lg:h-auto lg:items-start lg:gap-2.5 lg:rounded-[var(--radius-field)] lg:border-transparent lg:px-2.5 lg:py-2 lg:text-left",
                    selected
                      ? "border-accent/40 bg-accent-soft text-accent lg:bg-accent-soft"
                      : "border-line bg-surface text-muted hover:border-accent/40 hover:text-accent lg:bg-transparent",
                  )}
                >
                  <item.icon className="size-3.5 shrink-0 lg:mt-0.5 lg:size-4" aria-hidden="true" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{item.label}</span>
                    {item.hint ? (
                      <span className="hidden text-xs font-normal text-muted lg:block">{item.hint}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex min-w-0 flex-col gap-4">{rendered}</div>
    </div>
  );
}
