"use client";

import { Check, Users } from "lucide-react";
import { RATES, SEEK_STEPS, type PlayerPrefs } from "@/lib/player/prefs";

function sourceLabel(index: number): string {
  return `Kaynak ${index + 1}`;
}

export type PlayerMenuKind = "quality" | "subtitles" | "settings" | "sources";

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
  onOpenRoom?: () => void;
}

/**
 * Sade ve dokunmatik dostu oynatıcı menüleri (altyazı, ayarlar, kaynak, kalite).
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
  onOpenRoom,
}: PlayerMenusProps) {
  if (!menu) return null;

  const panelClass =
    "absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-[max(0.5rem,env(safe-area-inset-right,0px))] z-40 max-h-[68%] overflow-y-auto overscroll-contain rounded-lg bg-[#111114]/95 p-1.5 text-white shadow-[0_16px_48px_rgba(0,0,0,0.65)] ring-1 ring-white/10 backdrop-blur-xl sm:bottom-[5rem] sm:right-5";

  const rowClass =
    "flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm transition-colors hover:bg-white/10 active:bg-white/15 sm:min-h-9";

  return (
    <>
      <button
        type="button"
        className="absolute inset-0 z-20 cursor-default"
        onClick={onClose}
        aria-label="Menüyü kapat"
      />

      {menu === "sources" ? (
        <div className={`${panelClass} w-[min(14rem,calc(100%-1rem))]`}>
          <p className="px-3 py-1.5 text-xs font-medium text-white/55">Kaynak</p>
          {sources.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/55">Kaynak bulunamadı.</p>
          ) : (
            sources.map((source) => (
              <button
                key={source.index}
                type="button"
                onClick={() => onSelectSource(source.index)}
                className={rowClass}
              >
                <span className="truncate font-medium">
                  {sourceLabel(source.index)}
                  {source.quality ? (
                    <span className="ml-1.5 text-xs font-normal text-white/55">
                      {source.quality}
                    </span>
                  ) : null}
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
        <div className={`${panelClass} w-[min(12rem,calc(100%-1rem))]`}>
          <p className="px-3 py-1.5 text-xs font-medium text-white/55">Kalite</p>
          <button type="button" onClick={() => onSelectLevel(-1)} className={rowClass}>
            <span>Otomatik</span>
            {levelIndex === -1 ? (
              <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {levels.map((level) => (
            <button
              key={level.index}
              type="button"
              onClick={() => onSelectLevel(level.index)}
              className={rowClass}
            >
              <span>{level.label}</span>
              {levelIndex === level.index ? (
                <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
              ) : null}
            </button>
          ))}
          {levels.length === 0
            ? sources.map((source) => (
                <button
                  key={source.index}
                  type="button"
                  onClick={() => onSelectSource(source.index)}
                  className={rowClass}
                >
                  <span>{source.quality ?? sourceLabel(source.index)}</span>
                  {source.index === sourceIndex ? (
                    <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              ))
            : null}
        </div>
      ) : null}

      {menu === "subtitles" ? (
        <div className={`${panelClass} w-[min(14rem,calc(100%-1rem))]`}>
          <p className="px-3 py-1.5 text-xs font-medium text-white/55">Altyazı</p>
          <button type="button" onClick={() => onSelectSubtitle(-1)} className={rowClass}>
            <span>Kapalı</span>
            {activeSubtitle === -1 ? (
              <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {subtitleOptions.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/55">Altyazı bulunamadı.</p>
          ) : (
            subtitleOptions.map((option, index) => (
              <button
                key={`${option.label}-${index}`}
                type="button"
                onClick={() => onSelectSubtitle(index)}
                className={rowClass}
              >
                <span className="truncate">{option.label}</span>
                {activeSubtitle === index ? (
                  <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      {menu === "settings" ? (
        <div className={`${panelClass} w-[min(17.5rem,calc(100%-1rem))] p-2`}>
          <p className="px-2 pb-1.5 pt-0.5 text-xs font-medium text-white/55">Oynatma hızı</p>
          <div className="mb-3 flex flex-wrap gap-1 px-2">
            {RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => onUpdatePrefs({ rate })}
                aria-pressed={prefs.rate === rate}
                className={`min-h-9 min-w-11 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors sm:min-h-8 ${
                  prefs.rate === rate
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/85 hover:bg-white/20"
                }`}
              >
                {rate}×
              </button>
            ))}
          </div>

          <p className="px-2 pb-1.5 text-xs font-medium text-white/55">Sarma adımı</p>
          <div className="mb-3 flex flex-wrap gap-1 px-2">
            {SEEK_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => onUpdatePrefs({ seekStep: step })}
                aria-pressed={prefs.seekStep === step}
                className={`min-h-9 min-w-11 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors sm:min-h-8 ${
                  prefs.seekStep === step
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/85 hover:bg-white/20"
                }`}
              >
                {step} sn
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onUpdatePrefs({ autoSkipIntro: !prefs.autoSkipIntro })}
            aria-pressed={prefs.autoSkipIntro}
            className={rowClass}
          >
            <span>Intro’yu otomatik atla</span>
            {prefs.autoSkipIntro ? (
              <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : null}
          </button>

          {onOpenRoom ? (
            <button
              type="button"
              onClick={onOpenRoom}
              className={`${rowClass} sm:hidden`}
            >
              <span className="inline-flex items-center gap-2">
                <Users className="size-4 text-white/75" aria-hidden="true" />
                Oda ile izle
              </span>
            </button>
          ) : null}

          {levels.length > 0 ? (
            <>
              <p className="px-2 pb-1.5 pt-3 text-xs font-medium text-white/55">Kalite</p>
              <div className="flex flex-wrap gap-1 px-2 pb-1">
                <button
                  type="button"
                  onClick={() => onSelectLevel(-1)}
                  className={`min-h-9 rounded-md px-2.5 text-xs font-semibold transition-colors sm:min-h-8 ${
                    levelIndex === -1
                      ? "bg-white text-black"
                      : "bg-white/10 text-white/85 hover:bg-white/20"
                  }`}
                >
                  Otomatik
                </button>
                {levels.map((level) => (
                  <button
                    key={level.index}
                    type="button"
                    onClick={() => onSelectLevel(level.index)}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors sm:min-h-8 ${
                      levelIndex === level.index
                        ? "bg-white text-black"
                        : "bg-white/10 text-white/85 hover:bg-white/20"
                    }`}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {sources.length > 1 ? (
            <>
              <p className="px-2 pb-1 pt-3 text-xs font-medium text-white/55">Kaynak</p>
              <div className="flex flex-col gap-0.5">
                {sources.map((source) => (
                  <button
                    key={source.index}
                    type="button"
                    onClick={() => onSelectSource(source.index)}
                    className={rowClass}
                  >
                    <span className="truncate">
                      {sourceLabel(source.index)}
                      {source.quality ? (
                        <span className="ml-1.5 text-xs text-white/55">{source.quality}</span>
                      ) : null}
                    </span>
                    {source.index === sourceIndex ? (
                      <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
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
