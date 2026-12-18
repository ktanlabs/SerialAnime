"use client";

import {
  Captions,
  Maximize,
  MessageSquare,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Users,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useRef, useState } from "react";
import { formatTime } from "@/lib/player/sources";
import type { PlayerMenuKind } from "@/components/player/PlayerMenus";

/**
 * Profesyonel yayın platformu kontrol düğmeleri: mobilde en az 44×44 px dokunma alanı,
 * masaüstünde dengeli 40×40 px.
 */
const ICON_BTN =
  "grid size-10 shrink-0 place-items-center rounded-full text-white/95 transition-[background-color,transform,opacity] duration-150 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/90 active:scale-95 min-[360px]:size-11 sm:size-10";

interface PlayerControlsProps {
  title: string;
  episodeNumber: number;
  controlled: boolean;
  progress: number;
  bufferedPercent: number;
  currentTime: number;
  duration: number;
  playing: boolean;
  muted: boolean;
  volume: number;
  seekStep: number;
  subtitleOn: boolean;
  isFullscreen: boolean;
  menu: PlayerMenuKind | null;
  roomActive: boolean;
  roomChatOpen?: boolean;
  onOpenRoom: () => void;
  onToggleRoomChat?: () => void;
  onTogglePlay: () => void;
  onSeek: (value: number) => void;
  onSkipBy: (delta: number) => void;
  onToggleMute: () => void;
  onVolume: (value: number) => void;
  onToggleMenu: (kind: PlayerMenuKind) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  onControlsEnter: () => void;
  onControlsLeave: () => void;
}

/**
 * Minimal, kenardan kenara karartmalı (scrim) video kontrol katmanı.
 *
 * - Üstte yalnızca sade başlık satırı (tam ekran ve geniş görünümde okunaklı).
 * - Altta ince zaman çizgisi ve tek satır tutarlı kontrol çubuğu.
 * - Sürükleme sırasında sarma isteği bırakıldığı anda tek seferde uygulanır.
 * - 320 px mobil genişlikte bile taşma, kesilme ve üst üste binme olmaz.
 */
export function PlayerControls({
  title,
  episodeNumber,
  controlled,
  progress,
  bufferedPercent,
  currentTime,
  duration,
  playing,
  muted,
  volume,
  seekStep,
  subtitleOn,
  isFullscreen,
  menu,
  roomActive,
  roomChatOpen,
  onOpenRoom,
  onToggleRoomChat,
  onTogglePlay,
  onSeek,
  onSkipBy,
  onToggleMute,
  onVolume,
  onToggleMenu,
  onTogglePip,
  onToggleFullscreen,
  onControlsEnter,
  onControlsLeave,
}: PlayerControlsProps) {
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const [scrub, setScrub] = useState<number | null>(null);
  const scrubRef = useRef<number | null>(null);

  const shownTime = scrub ?? currentTime;
  const shownProgress =
    scrub !== null && duration > 0
      ? Math.min(Math.max((scrub / duration) * 100, 0), 100)
      : progress;

  function changeScrub(value: number) {
    scrubRef.current = value;
    setScrub(value);
  }

  function commitScrub() {
    const value = scrubRef.current;
    if (value === null) return;
    scrubRef.current = null;
    setScrub(null);
    onSeek(value);
  }

  return (
    <>
      {/* Üst başlık karartması: yalnızca tam ekranda veya masaüstünde sakin bir bilgi satırı */}
      <div
        aria-hidden={!controlled}
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/75 via-black/30 to-transparent px-[max(0.875rem,env(safe-area-inset-left,0px))] pb-8 pt-[max(0.75rem,env(safe-area-inset-top,0px))] transition-opacity duration-200 sm:px-6 sm:pb-12 sm:pt-5 ${
          controlled ? "opacity-100" : "opacity-0"
        } ${isFullscreen ? "block" : "hidden sm:block"}`}
      >
        <p className="truncate pr-12 text-sm font-semibold tracking-tight text-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] sm:text-base">
          {title}
          <span className="ml-2 font-normal text-white/70">· {episodeNumber}. Bölüm</span>
        </p>
      </div>

      {/* Alt kontrol katmanı: kutusuz, sade, kenardan kenara scrim */}
      <div
        aria-hidden={!controlled}
        onPointerEnter={onControlsEnter}
        onPointerLeave={onControlsLeave}
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/92 via-black/55 to-transparent pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] pt-10 transition-opacity duration-200 sm:px-5 sm:pb-3 sm:pt-16 ${
          controlled ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {/* İlerleme çizgisi — geniş dokunmatik alan, ince görsel iz */}
        <div className="group/bar relative mb-0.5 flex h-6 w-full items-center sm:mb-1 sm:h-5">
          <div className="relative h-[3px] w-full rounded-full bg-white/25 transition-[height] duration-150 group-hover/bar:h-[5px]">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-white/35"
              style={{ width: `${bufferedPercent}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-primary"
              style={{ width: `${shownProgress}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.55)] transition-transform duration-150 group-hover/bar:scale-125 sm:scale-90 sm:group-hover/bar:scale-110"
              style={{ left: `${shownProgress}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.5}
            value={shownTime}
            onChange={(event) => changeScrub(Number(event.target.value))}
            onPointerUp={commitScrub}
            onPointerCancel={commitScrub}
            onKeyUp={commitScrub}
            onBlur={commitScrub}
            aria-label={`İlerleme: ${title} ${episodeNumber}. bölüm`}
            aria-valuetext={`${formatTime(shownTime)} / ${formatTime(duration)}`}
            className="absolute inset-x-0 -top-2.5 z-10 h-11 w-full cursor-pointer touch-none appearance-none bg-transparent opacity-0"
          />
        </div>

        {/* Tek satır ana kontroller */}
        <div className="flex min-w-0 items-center justify-between gap-0.5 text-white sm:gap-1">
          {/* Sol küme: oynat/duraklat, sarma (masaüstü), ses, zaman */}
          <div className="flex min-w-0 items-center gap-0 sm:gap-1">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={playing ? "Duraklat" : "Oynat"}
              className={ICON_BTN}
            >
              {playing ? (
                <Pause className="size-5 fill-current sm:size-[22px]" aria-hidden="true" />
              ) : (
                <Play className="size-5 translate-x-px fill-current sm:size-[22px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSkipBy(-seekStep)}
              aria-label={`${seekStep} saniye geri`}
              className={`${ICON_BTN} hidden sm:grid`}
            >
              <RotateCcw className="size-[19px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSkipBy(seekStep)}
              aria-label={`${seekStep} saniye ileri`}
              className={`${ICON_BTN} hidden sm:grid`}
            >
              <RotateCw className="size-[19px]" aria-hidden="true" />
            </button>

            {/* Ses: dar ekranda tek sessiz düğmesi, geniş ekranda açılır ses kaydırıcısı */}
            <div className="group/vol flex items-center">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? "Sesi aç" : "Sesi kapat"}
                className={ICON_BTN}
              >
                <VolumeIcon className="size-5" aria-hidden="true" />
              </button>
              <div className="hidden w-0 overflow-hidden transition-[width] duration-150 md:block md:group-hover/vol:w-20 md:focus-within:w-20">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(event) => onVolume(Number(event.target.value))}
                  aria-label="Ses düzeyi"
                  className="mx-1 h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/30 accent-white [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
                />
              </div>
            </div>

            <span className="ml-0.5 min-w-0 truncate select-none text-[11px] font-medium tabular-nums text-white/90 sm:ml-1.5 sm:shrink-0 sm:text-xs">
              {formatTime(shownTime)}
              <span className="mx-1 text-white/45">/</span>
              <span className="text-white/70">{formatTime(duration)}</span>
            </span>
          </div>

          {/* Sağ küme: altyazı, oda (yalnızca aktif sohbet varsa sohbet), ayarlar, PiP, tam ekran */}
          <div className="flex shrink-0 items-center gap-0 sm:gap-0.5">
            {roomActive ? (
              <button
                type="button"
                onClick={onToggleRoomChat}
                aria-label={roomChatOpen ? "Sohbeti gizle" : "Sohbeti göster"}
                className={`${ICON_BTN} ${roomChatOpen ? "text-primary" : ""}`}
              >
                <MessageSquare className="size-[19px]" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={onOpenRoom}
              aria-label="Oda ile izle"
              className={`${ICON_BTN} hidden sm:grid ${roomActive ? "text-primary" : ""}`}
            >
              <Users className="size-[19px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onToggleMenu("subtitles")}
              aria-label="Altyazı"
              aria-pressed={subtitleOn}
              className={`${ICON_BTN} ${menu === "subtitles" || subtitleOn ? "text-primary" : ""}`}
            >
              <Captions className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onToggleMenu("settings")}
              aria-label="Ayarlar"
              aria-expanded={menu === "settings"}
              className={`${ICON_BTN} ${menu === "settings" ? "bg-white/15" : ""}`}
            >
              <Settings className="size-[19px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTogglePip}
              aria-label="Küçük pencere"
              className={`${ICON_BTN} hidden md:grid`}
            >
              <PictureInPicture2 className="size-[19px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Tam ekrandan çık" : "Tam ekran"}
              className={ICON_BTN}
            >
              {isFullscreen ? (
                <Minimize className="size-5" aria-hidden="true" />
              ) : (
                <Maximize className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
