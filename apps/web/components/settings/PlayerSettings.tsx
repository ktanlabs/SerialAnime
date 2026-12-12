"use client";

import { useSyncExternalStore } from "react";
import { Check, Gauge, ListVideo, SkipForward, type LucideIcon } from "lucide-react";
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
 *
 * `autoSkipIntro` ve `autoplayNextEpisode` giriş yapılmışsa hesaba da yazılır; hız, sarma ve
 * görüntü profili cihaza bağlı olduğu için yalnızca bu cihazda saklanır.
 */
export function PlayerSettings({ signedIn }: { signedIn: boolean }) {
  const prefs = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => DEFAULT_PREFS);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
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
                "h-9 rounded-control px-3.5 text-sm font-semibold transition-colors",
                prefs.rate === rate
                  ? "bg-foreground text-background"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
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
                "h-9 rounded-control px-3.5 text-sm font-semibold transition-colors",
                prefs.seekStep === step
                  ? "bg-foreground text-background"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {step} sn
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Oynatıcıda yön tuşları ve çift dokunuş bu adımı kullanır.</p>
      </div>

      <div className="flex flex-col gap-2">
        <SwitchRow
          icon={SkipForward}
          title="İntroyu otomatik atla"
          description="Bölüm açılınca intro aralığı atlanır."
          checked={prefs.autoSkipIntro}
          onToggle={() => writePrefs({ autoSkipIntro: !prefs.autoSkipIntro })}
        />
        <SwitchRow
          icon={ListVideo}
          title="Sonraki bölüme geç"
          description="Bölüm bitince 5 saniye geri sayımdan sonra sıradaki bölüm açılır."
          checked={prefs.autoplayNextEpisode}
          onToggle={() => writePrefs({ autoplayNextEpisode: !prefs.autoplayNextEpisode })}
        />
      </div>

      {prefs.upscale !== "off" ? (
        <p className="rounded-control bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          SerialUpscale profili: <span className="font-semibold text-foreground">{prefs.upscale}</span>. Kaliteyi
          oynatıcı menüsünden değiştirebilirsin.
        </p>
      ) : null}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {signedIn
          ? "İntro atlama ve sonraki bölüm tercihin hesabına yazılır; hız, sarma ve görüntü profili her cihazda ayrı seçilir."
          : "Oynatıcı ayarları bu cihazda saklanır; her cihazda ayrı seçebilirsin. Giriş yaparsan intro ve sonraki bölüm tercihin hesabına yazılır."}
      </p>
    </div>
  );
}

/** İki durumlu satır: tüm kart tıklanabilir, kapalıyken de dokunma alanı 44px'in altına inmez. */
function SwitchRow({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className="flex items-center justify-between gap-3 rounded-control bg-muted/40 px-3.5 py-3 text-left transition-colors hover:bg-muted/70"
    >
      <span className="flex min-w-0 items-start gap-2.5">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border transition-colors",
          checked
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-transparent text-transparent ring-1 ring-border",
        )}
      >
        <Check className="size-3.5" />
      </span>
    </button>
  );
}
