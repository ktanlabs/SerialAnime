"use client";

import { Children, isValidElement, useState, type ReactNode } from "react";
import {
  BellRing,
  Link2,
  LockKeyhole,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/core/cn";

/** İkon adları sunucudan metin olarak gelir: bileşen referansı RSC sınırından geçemez. */
export type SettingsIconName = "palette" | "play" | "bell" | "shield" | "sparkles" | "lock" | "link" | "user";

const ICONS: Record<SettingsIconName, LucideIcon> = {
  palette: Palette,
  play: Play,
  bell: BellRing,
  shield: ShieldCheck,
  sparkles: Sparkles,
  lock: LockKeyhole,
  link: Link2,
  user: UserRound,
};

export interface SettingsSectionMeta {
  id: string;
  label: string;
  hint?: string;
  icon: SettingsIconName;
}

interface SettingsShellProps {
  sections: readonly SettingsSectionMeta[];
  /** Her biri `id` prop'u taşıyan bölüm elemanları. */
  children: ReactNode;
}

/**
 * Ayarlar düzeni: mobilde yatay kaydırmalı bölüm şeridi, geniş ekranda yapışkan liste.
 * Yalnızca seçili bölüm render edilir; tek bir form çökse diğerleri etkilenmez.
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
        className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-20 -mx-4 border-b border-line bg-bg/95 px-4 py-1.5 backdrop-blur-md sm:-mx-5 sm:px-5 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none"
      >
        <ul className="flex flex-wrap gap-1.5 lg:sticky lg:top-[calc(var(--header-h)+1.25rem)] lg:flex-col lg:flex-nowrap lg:gap-1 lg:rounded-[var(--radius-card)] lg:border lg:border-line lg:bg-surface lg:p-2 lg:shadow-sm">
          {sections.map((item) => {
            const Icon = ICONS[item.icon];
            const selected = item.id === active;
            return (
              <li key={item.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => setActive(item.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex h-9 w-auto items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[0.8rem] font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm lg:h-auto lg:w-full lg:items-start lg:gap-2.5 lg:rounded-[var(--radius-field)] lg:border-transparent lg:px-2.5 lg:py-2 lg:text-left lg:text-sm",
                    selected
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-line bg-surface text-muted hover:border-accent/40 hover:text-accent lg:bg-transparent",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 sm:size-4 lg:mt-0.5" aria-hidden="true" />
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
