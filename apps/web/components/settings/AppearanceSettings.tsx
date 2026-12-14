"use client";

import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { THEME_CHOICES, THEME_LABELS, type ThemeChoice } from "@/lib/core/theme";
import { useHydrated } from "@/lib/core/hydration";
import { cn } from "@/lib/core/cn";
import { ThemeExtras } from "@/components/settings/ThemeExtras";

/**
 * Görünüm ayarları.
 *
 * Tema (açık, koyu, sistem) ve üzerine iki kişiselleştirme: vurgu rengi ve OLED
 * siyah zemin. Hepsi cihazda saklanır, ilk boyamadan önce uygulanır.
 */

const THEME_META: Record<ThemeChoice, { hint: string; icon: typeof Sun; swatches: [string, string] }> = {
  system: {
    hint: "Cihazı takip eder",
    icon: Monitor,
    swatches: ["oklch(1 0 0)", "oklch(0.141 0.005 285.823)"],
  },
  light: {
    hint: "Gündüz",
    icon: Sun,
    swatches: ["oklch(1 0 0)", "oklch(0.967 0.001 286.375)"],
  },
  dark: {
    hint: "Gece",
    icon: Moon,
    swatches: ["oklch(0.141 0.005 285.823)", "oklch(0.21 0.006 285.885)"],
  },
};

export function AppearanceSettings() {
  const { theme: storedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();

  const theme: ThemeChoice =
    hydrated && THEME_CHOICES.includes(storedTheme as ThemeChoice)
      ? (storedTheme as ThemeChoice)
      : "system";

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Tema" className="grid gap-3 sm:grid-cols-3">
        {THEME_CHOICES.map((choice) => {
          const meta = THEME_META[choice];
          const Icon = meta.icon;
          const active = theme === choice;

          return (
            <button
              key={choice}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(choice)}
              className={cn(
                "press group/theme flex flex-col gap-3 rounded-surface border p-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-halo",
                active
                  ? "border-primary bg-card shadow-surface"
                  : "border-border bg-card hover:bg-accent",
              )}
            >
              <span
                className="flex h-14 gap-1 overflow-hidden rounded-control border"
                aria-hidden="true"
              >
                <span className="flex-1" style={{ background: meta.swatches[0] }} />
                <span className="flex-1" style={{ background: meta.swatches[1] }} />
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {THEME_LABELS[choice]}
                </span>
                {active ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
              </span>
              <span className="text-xs text-muted-foreground">{meta.hint}</span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Tema seçimi bu cihazda saklanır ve sayfa yenilenmeden uygulanır.
      </p>

      <div className="border-t pt-4">
        <ThemeExtras />
      </div>
    </div>
  );
}
