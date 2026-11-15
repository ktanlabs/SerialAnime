"use client";

import { useSyncExternalStore } from "react";
import { Check, Gauge, SkipForward } from "lucide-react";
import { cn } from "@/lib/core/cn";

const PREFS_KEY = "serialanime.player.prefs";
const SEEK_STEPS = [3, 5, 10, 15, 30] as const;
const RATES = [0.75, 1, 1.25, 1.5, 2] as const;

interface PlayerPrefs {
  seekStep: number;
  rate: number;
  autoSkipIntro: boolean;
}

const DEFAULTS: PlayerPrefs = { seekStep: 5, rate: 1, autoSkipIntro: false };

function readPrefs(): PlayerPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
    return {
      seekStep: SEEK_STEPS.includes(Number(parsed.seekStep) as (typeof SEEK_STEPS)[number])
        ? Number(parsed.seekStep)
        : DEFAULTS.seekStep,
      rate: RATES.includes(Number(parsed.rate) as (typeof RATES)[number]) ? Number(parsed.rate) : DEFAULTS.rate,
      autoSkipIntro: parsed.autoSkipIntro === true,
    };
  } catch {
    return DEFAULTS;
  }
}

/**
 * Aynı anahtar oynatıcıda da okunur. Depo modül düzeyinde tutulur ve
 * `useSyncExternalStore` ile abone olunur; efekt içinde setState çağrılmaz.
 */
let cache: PlayerPrefs | null = null;
const listeners = new Set<() => void>();

function snapshot(): PlayerPrefs {
  if (!cache) cache = readPrefs();
  return cache;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function write(patch: Partial<PlayerPrefs>): void {
  cache = { ...snapshot(), ...patch };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(cache));
  } catch {
    /* depolama kapalıysa oturumluk kalır */
  }
  for (const listener of listeners) listener();
}

export function PlayerSettings() {
  const prefs = useSyncExternalStore(subscribe, snapshot, () => DEFAULTS);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          <Gauge className="size-3.5 text-primary" aria-hidden="true" />
          Varsayılan oynatma hızı
        </p>
        <div className="flex flex-wrap gap-1.5">
          {RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => write({ rate })}
              aria-pressed={prefs.rate === rate}
              className={cn(
                "h-9 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
                prefs.rate === rate
                  ? "border-primary bg-accent-soft text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          <SkipForward className="size-3.5 text-primary" aria-hidden="true" />
          Sarma adımı
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SEEK_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => write({ seekStep: step })}
              aria-pressed={prefs.seekStep === step}
              className={cn(
                "h-9 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
                prefs.seekStep === step
                  ? "border-primary bg-accent-soft text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {step} sn
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Oynatıcıda yön tuşları ve çift dokunuş bu adımı kullanır.</p>
      </div>

      <button
        type="button"
        onClick={() => write({ autoSkipIntro: !prefs.autoSkipIntro })}
        aria-pressed={prefs.autoSkipIntro}
        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary/40"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold">İntroyu otomatik atla</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">Bölüm açılınca intro aralığı atlanır.</span>
        </span>
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full border transition-colors",
            prefs.autoSkipIntro ? "border-primary bg-primary text-primary-foreground" : "border-border text-transparent",
          )}
        >
          <Check className="size-3.5" aria-hidden="true" />
        </span>
      </button>

      <p className="text-xs text-muted-foreground">Oynatıcı ayarları bu cihazda saklanır; her cihazda ayrı seçebilirsin.</p>
    </div>
  );
}
