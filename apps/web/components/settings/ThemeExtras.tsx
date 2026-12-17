"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Check, Moon, Snowflake } from "lucide-react";
import { useTheme } from "next-themes";
import {
  ACCENT_CHOICES,
  ACCENT_LABELS,
  ACCENT_STORAGE_KEY,
  ACCENT_SWATCHES,
  DEFAULT_ACCENT,
  SURFACE_STORAGE_KEY,
  isAccentChoice,
  type AccentChoice,
} from "@/lib/core/theme";
import {
  NEW_YEAR_CHOICES,
  NEW_YEAR_EVENT,
  NEW_YEAR_LABELS,
  NEW_YEAR_STORAGE_KEY,
  readNewYearPref,
  writeNewYearPref,
  type NewYearPref,
} from "@/lib/core/new-year";
import { cn } from "@/lib/core/cn";

/*
 * Vurgu rengi ve yüzey seçimi.
 *
 * İki değer de `<html>` özniteliğidir (`data-accent`, `data-surface`); globals.css
 * bunları okur. Seçim localStorage'da tutulur ve ilk boyamadan önce layout'taki
 * betik tarafından uygulanır, böylece sayfa yenilenirken renk sıçramaz.
 */

const ACCENT_EVENT = "serialanime-accent-change";

function readAccent(): AccentChoice {
  if (typeof window === "undefined") return DEFAULT_ACCENT;
  try {
    const value = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    return isAccentChoice(value) ? value : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(ACCENT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(ACCENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function applyAccent(value: AccentChoice) {
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, value);
  } catch {
    /* depolama kapalıysa yalnızca bu oturum için uygulanır */
  }
  document.documentElement.setAttribute("data-accent", value);
  window.dispatchEvent(new Event(ACCENT_EVENT));
}

export function ThemeExtras() {
  const accent = useSyncExternalStore(subscribe, readAccent, () => DEFAULT_ACCENT);
  const { resolvedTheme, setTheme } = useTheme();

  // Tema "sistem" ise OLED seçimi yalnızca koyu görünümde etkilidir; seçim korunur.
  const [oled, setOled] = useOled();
  const newYearPref = useSyncExternalStore<NewYearPref>(
    (callback) => {
      const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === NEW_YEAR_STORAGE_KEY) callback();
      };
      window.addEventListener(NEW_YEAR_EVENT, callback);
      window.addEventListener("storage", onStorage);
      return () => {
        window.removeEventListener(NEW_YEAR_EVENT, callback);
        window.removeEventListener("storage", onStorage);
      };
    },
    readNewYearPref,
    () => "auto" as NewYearPref,
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold">Vurgu rengi</p>
          <p className="text-xs text-muted-foreground">{ACCENT_LABELS[accent]}</p>
        </div>
        <div role="radiogroup" aria-label="Vurgu rengi" className="flex flex-wrap gap-2">
          {ACCENT_CHOICES.map((choice) => {
            const active = accent === choice;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={ACCENT_LABELS[choice]}
                onClick={() => applyAccent(choice)}
                className={cn(
                  "press relative grid size-11 place-items-center rounded-full border-2 outline-none focus-visible:ring-[3px] focus-visible:ring-halo",
                  active ? "border-foreground" : "border-transparent",
                )}
                style={{ background: ACCENT_SWATCHES[choice] }}
              >
                {active ? <Check className="size-5 text-white" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Düğmeler, bağlantılar ve ilerleme çubukları bu rengi kullanır.
        </p>
      </div>

      <label className="flex items-start justify-between gap-4 rounded-surface border bg-card p-3">
        <span className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-secondary text-foreground">
            <Moon className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">OLED siyah</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              Koyu temada zemin tam siyah olur. Koyu renkli ekranlarda daha az güç harcar.
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          checked={oled}
          onChange={(event) => setOled(event.target.checked)}
          className="mt-2 size-6 shrink-0 accent-[var(--primary)]"
          aria-label="OLED siyah zemini kullan"
        />
      </label>

      <div className="flex flex-col gap-2 rounded-surface border bg-card p-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-secondary text-foreground">
            <Snowflake className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Yılbaşı teması</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Mevsimsel kar efekti. Otomatik seçenekte 15 Aralık – 6 Ocak arasında görünür. Hareketi
              azalt tercihi açıkken çalışmaz.
            </p>
          </div>
        </div>
        <div role="radiogroup" aria-label="Yılbaşı teması" className="flex flex-wrap gap-2">
          {NEW_YEAR_CHOICES.map((choice) => {
            const active = newYearPref === choice;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => writeNewYearPref(choice)}
                className={cn(
                  "h-9 rounded-control border px-3.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary",
                )}
              >
                {NEW_YEAR_LABELS[choice]}
              </button>
            );
          })}
        </div>
      </div>

      {resolvedTheme === "light" && oled ? (
        <p className="text-xs text-muted-foreground">
          Açık temada görünmez. Koyu temaya geçtiğinde uygulanır.{" "}
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className="font-semibold text-primary underline underline-offset-2"
          >
            Koyu temaya geç
          </button>
        </p>
      ) : null}
    </div>
  );
}

function readOled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SURFACE_STORAGE_KEY) === "oled";
  } catch {
    return false;
  }
}

function useOled(): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    (callback) => {
      window.addEventListener("storage", callback);
      window.addEventListener("serialanime-surface-change", callback);
      return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener("serialanime-surface-change", callback);
      };
    },
    readOled,
    () => false,
  );

  const set = (next: boolean) => {
    try {
      window.localStorage.setItem(SURFACE_STORAGE_KEY, next ? "oled" : "default");
    } catch {
      /* no-op */
    }
    if (next) document.documentElement.setAttribute("data-surface", "oled");
    else document.documentElement.removeAttribute("data-surface");
    window.dispatchEvent(new Event("serialanime-surface-change"));
  };

  useEffect(() => {
    // Depolama başka bir sekmede değişirse özniteliği eşitle.
    if (value) document.documentElement.setAttribute("data-surface", "oled");
    else document.documentElement.removeAttribute("data-surface");
  }, [value]);

  return [value, set];
}
