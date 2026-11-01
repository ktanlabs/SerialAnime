"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  THEME_CHOICES,
  THEME_LABELS,
  applyTheme,
  readStoredTheme,
  subscribeToTheme,
  type ThemeChoice,
} from "@/lib/core/theme";
import { cn } from "@/lib/core/cn";

const getServerSnapshot = (): ThemeChoice => "system";

/** Görünüm ayarı: Sistem / Açık / Koyu / AMOLED. Tercih bu cihazda saklanır. */
export function ThemePicker() {
  const choice = useSyncExternalStore(subscribeToTheme, readStoredTheme, getServerSnapshot);

  // "Sistem" seçiliyken işletim sistemi teması değişirse anında takip et.
  useEffect(() => {
    if (choice !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [choice]);

  return (
    <fieldset>
      <legend className="text-sm font-semibold">Tema</legend>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {THEME_CHOICES.map((value) => (
          <label
            key={value}
            className={cn(
              "flex h-12 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
              choice === value
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-fg",
            )}
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={choice === value}
              onChange={() => applyTheme(value)}
              className="sr-only"
            />
            {THEME_LABELS[value]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
