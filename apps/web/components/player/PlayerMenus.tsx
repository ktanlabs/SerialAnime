"use client";

import { Check } from "lucide-react";
import {
  UPSCALE_PROFILE_HINTS,
  UPSCALE_PROFILE_LABELS,
  UPSCALE_PROFILES,
} from "@serialanime/shared";
import { RATES, SEEK_STEPS, type PlayerPrefs } from "@/lib/player/prefs";

/** Kaynak yalnızca sıra numarasıyla anılır: başka sitelerin adı gösterilmez. */
function sourceLabel(index: number): string {
  return `Kaynak ${index + 1}`;
}

/** Oynatıcıda aynı anda yalnızca bir menü açık olur. */
export type PlayerMenuKind = "quality" | "subtitles" | "settings" | "sources";

/** Menüde listelenen sağlam kaynak (bozuk işaretlenenler sayfada elenir). */
export interface PlayerMenuSource {
  index: number;
  server: string | null;
  quality: string | null;
}

interface PlayerMenusProps {
  menu: PlayerMenuKind | null;
  onClose: () => void;
  sources: PlayerMenuSource[];
  sourceIndex: number;
  onSelectSource: (index: number) => void;
  levels: { index: number; label: string }[];
  levelIndex: number;
  onSelectLevel: (index: number) => void;
  subtitleOptions: { label: string; lang: string }[];
  activeSubtitle: number;
  onSelectSubtitle: (index: number) => void;
  prefs: PlayerPrefs;
  onUpdatePrefs: (patch: Partial<PlayerPrefs>) => void;
}

/**
 * Oynatıcının açılır menüleri (kaynak, kalite, altyazı, ayarlar).
 *
 * Durum tutmaz: seçimler ve tercihler `AnimePlayer`dan gelir. Böylece oynatıcı motoru
 * (kaynak çözme, HLS, sarma, ilerleme kaydı) arayüzden ayrı kalır.
 */
export function PlayerMenus({
  menu,
  onClose,
  sources,
  sourceIndex,
  onSelectSource,
  levels,
  levelIndex,
  onSelectLevel,
  subtitleOptions,
  activeSubtitle,
  onSelectSubtitle,
  prefs,
  onUpdatePrefs,
}: PlayerMenusProps) {
  if (!menu) return null;

  return (
    <>
      <button
        type="button"
        className="absolute inset-0 z-20 cursor-default"
        onClick={onClose}
        aria-label="Menüyü kapat"
      />

      {menu === "sources" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-[min(14rem,calc(100vw-1rem))] overflow-y-auto rounded-surface border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kaynak
          </p>
          {sources.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/50">Kaynak bulunamadı.</p>
          ) : (
            sources.map((source) => (
              <button
                key={source.index}
                type="button"
                onClick={() => onSelectSource(source.index)}
                className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-sm hover:bg-white/10"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">
                    {sourceLabel(source.index)}
                  </span>
                  <span className="text-[0.68rem] text-white/55">
                    {source.quality ?? "kalite bilinmiyor"}
                  </span>
                </span>
                {source.index === sourceIndex ? (
                  <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      {menu === "quality" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 w-44 overflow-hidden rounded-surface border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kalite
          </p>
          <button
            type="button"
            onClick={() => onSelectLevel(-1)}
            className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-sm hover:bg-white/10"
          >
            Otomatik
            {levelIndex === -1 ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {levels.map((level) => (
            <button
              key={level.index}
              type="button"
              onClick={() => onSelectLevel(level.index)}
              className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-sm hover:bg-white/10"
            >
              {level.label}
              {levelIndex === level.index ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : null}
            </button>
          ))}
          {/* Tek dosyalı kaynaklarda kalite, kaynağın kendi çözünürlüğüdür: kaynak seçimi kalite olur. */}
          {levels.length === 0
            ? sources.map((source) => (
                <button
                  key={source.index}
                  type="button"
                  onClick={() => onSelectSource(source.index)}
                  className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-sm hover:bg-white/10"
                >
                  {source.quality ?? sourceLabel(source.index)}
                  {source.index === sourceIndex ? (
                    <Check className="size-4 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              ))
            : null}
        </div>
      ) : null}

      {menu === "subtitles" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-52 overflow-y-auto rounded-surface border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Altyazı
          </p>
          <button
            type="button"
            onClick={() => onSelectSubtitle(-1)}
            className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-sm hover:bg-white/10"
          >
            Kapalı
            {activeSubtitle === -1 ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {subtitleOptions.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/50">Bu kaynakta altyazı bulunamadı.</p>
          ) : (
            subtitleOptions.map((option, index) => (
              <button
                key={`${option.label}-${index}`}
                type="button"
                onClick={() => onSelectSubtitle(index)}
                className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-sm hover:bg-white/10"
              >
                {option.label}
                {activeSubtitle === index ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      {menu === "settings" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-[min(19rem,calc(100%-1rem))] overflow-y-auto rounded-surface border border-white/15 bg-black/90 p-2 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Oynatma hızı
          </p>
          <div className="mb-2 flex flex-wrap gap-1 px-1">
            {RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => onUpdatePrefs({ rate })}
                aria-pressed={prefs.rate === rate}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.rate === rate
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
          <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Atla adımı
          </p>
          <div className="mb-2 flex flex-wrap gap-1 px-1">
            {SEEK_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => onUpdatePrefs({ seekStep: step })}
                aria-pressed={prefs.seekStep === step}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.seekStep === step
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {step}s
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ autoSkipIntro: !prefs.autoSkipIntro })}
            aria-pressed={prefs.autoSkipIntro}
            className="flex w-full items-center justify-between gap-2 rounded-control px-2 py-2 text-left text-sm hover:bg-white/10"
          >
            İntroyu otomatik atla
            {prefs.autoSkipIntro ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>

          <p className="px-1 pb-1 pt-2 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            SerialUpscale (cihaz içi)
          </p>
          <div className="mb-1 flex flex-wrap gap-1 px-1">
            {UPSCALE_PROFILES.map((profile) => (
              <button
                key={profile}
                type="button"
                onClick={() => onUpdatePrefs({ upscale: profile })}
                aria-pressed={prefs.upscale === profile}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.upscale === profile
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {UPSCALE_PROFILE_LABELS[profile]}
              </button>
            ))}
          </div>
          <p className="px-1 pb-2 text-[0.68rem] leading-relaxed text-white/60">
            {UPSCALE_PROFILE_HINTS[prefs.upscale]} Görüntü cihazın GPU&apos;sunda işlenir; cihaz
            zorlanırsa kapat.
          </p>

          {/* Dar ekranda kaynak ve kalite seçimi burada; geniş ekranda kontrol çubuğunda ayrı düğmeler var. */}
          <p className="px-1 pb-1 pt-2 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kaynak
          </p>
          <div className="mb-2 flex flex-col gap-0.5 px-1">
            {sources.length === 0 ? (
              <p className="text-xs text-white/50">Kaynak bulunamadı.</p>
            ) : (
              sources.map((source) => (
                <button
                  key={source.index}
                  type="button"
                  onClick={() => onSelectSource(source.index)}
                  className="flex items-center justify-between gap-2 rounded-control px-2 py-1.5 text-left text-sm hover:bg-white/10"
                >
                  <span className="truncate">
                    {sourceLabel(source.index)}
                    <span className="ml-1.5 text-[0.7rem] text-white/50">
                      {source.quality ?? ""}
                    </span>
                  </span>
                  {source.index === sourceIndex ? (
                    <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              ))
            )}
          </div>

          {levels.length > 0 ? (
            <>
              <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
                Kalite
              </p>
              <div className="flex flex-wrap gap-1 px-1">
                <button
                  type="button"
                  onClick={() => onSelectLevel(-1)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    levelIndex === -1
                      ? "bg-white text-black"
                      : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  Otomatik
                </button>
                {levels.map((level) => (
                  <button
                    key={level.index}
                    type="button"
                    onClick={() => onSelectLevel(level.index)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      levelIndex === level.index
                        ? "bg-white text-black"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                    }`}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
