"use client";

import { useTheme } from "next-themes";
import { Moon, Smartphone, Sun, Square } from "lucide-react";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/core/theme";
import { useHydrated } from "@/lib/core/hydration";
import { cn } from "@/lib/core/cn";

const ICONS = { system: Smartphone, light: Sun, dark: Moon, amoled: Square } as const;
const LABELS: Record<ThemeChoice, string> = {
  system: "Tema: sistem",
  light: "Tema: açık",
  dark: "Tema: koyu",
  amoled: "Tema: AMOLED",
};

/** Tek dokunuşla tema döngüsü: sistem → açık → koyu → AMOLED. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();

  const current: ThemeChoice =
    hydrated && THEME_CHOICES.includes(theme as ThemeChoice) ? (theme as ThemeChoice) : "system";
  const Icon = ICONS[current];
  const next: ThemeChoice = THEME_CHOICES[(THEME_CHOICES.indexOf(current) + 1) % THEME_CHOICES.length] ?? "system";

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`${LABELS[current]} — ${LABELS[next]} olarak değiştir`}
      title={LABELS[current]}
      className={cn(
        "grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <Icon className="size-[1.15rem]" aria-hidden="true" />
    </button>
  );
}
