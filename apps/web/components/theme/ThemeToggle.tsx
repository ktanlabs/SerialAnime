"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Smartphone, Sun, Square } from "lucide-react";
import {
  THEME_CHOICES,
  applyTheme,
  readStoredTheme,
  subscribeToTheme,
  type ThemeChoice,
} from "@/lib/core/theme";
import { cn } from "@/lib/core/cn";

const ICONS = { system: Smartphone, light: Sun, dark: Moon, amoled: Square } as const;
const LABELS: Record<ThemeChoice, string> = {
  system: "Tema: sistem",
  light: "Tema: açık",
  dark: "Tema: koyu",
  amoled: "Tema: AMOLED",
};

const getServerSnapshot = (): ThemeChoice => "system";

/** Tek dokunuşla tema döngüsü: sistem → açık → koyu → AMOLED. */
export function ThemeToggle({ className }: { className?: string }) {
  const choice = useSyncExternalStore(subscribeToTheme, readStoredTheme, getServerSnapshot);

  useEffect(() => {
    if (choice !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [choice]);

  const Icon = ICONS[choice];
  const next: ThemeChoice = THEME_CHOICES[(THEME_CHOICES.indexOf(choice) + 1) % THEME_CHOICES.length] ?? "system";

  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      aria-label={`${LABELS[choice]} — ${LABELS[next]} olarak değiştir`}
      title={LABELS[choice]}
      className={cn(
        "grid size-10 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-fg",
        className,
      )}
    >
      <Icon className="size-[1.15rem]" aria-hidden="true" />
    </button>
  );
}
