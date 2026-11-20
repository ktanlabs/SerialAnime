"use client";

import { useSyncExternalStore } from "react";
import { Check, Gauge, SkipForward } from "lucide-react";
import { cn } from "@/lib/core/cn";
import {
  DEFAULT_PREFS,
  RATES,
  SEEK_STEPS,
  prefsSnapshot,
  subscribePrefs,
  writePrefs,
} from "@/lib/player/prefs";

/**
 * Depo `lib/player/prefs.ts`te tek: burada ikinci bir kopya tutulmaz. Aksi hâlde ayarlar
 * sayfasındaki önbellek ile oynatıcınınki ayrışıyor, oynatıcı eski değeri görüyor ve kısmi
 * yazma (ör. yalnızca hız) diğer tercihleri — SerialUpscale profilini — siliyordu.
 */
export function PlayerSettings() {
  const prefs = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => DEFAULT_PREFS);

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
              onClick={() => writePrefs({ rate })}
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
              onClick={() => writePrefs({ seekStep: step })}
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
        onClick={() => writePrefs({ autoSkipIntro: !prefs.autoSkipIntro })}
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

      {prefs.upscale !== "off" ? (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          SerialUpscale profili: <span className="font-semibold text-foreground">{prefs.upscale}</span>. Kaliteyi
          oynatıcı menüsünden değiştirebilirsin.
        </p>
      ) : null}

      <p className="text-xs text-muted-foreground">Oynatıcı ayarları bu cihazda saklanır; her cihazda ayrı seçebilirsin.</p>
    </div>
  );
}
