"use client";

import { useRef, useState } from "react";
import {
  Captions,
  Maximize,
  MessageSquare,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Settings,
  Users,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "@/lib/player/sources";
import type { PlayerMenuKind } from "@/components/player/PlayerMenus";

/** Kontrol düğmeleri: mobilde 38 px, masaüstünde 42 px dokunma alanı. */
const BTN =
  "grid size-9.5 shrink-0 place-items-center rounded-full text-white/95 transition-[background-color,transform,color] duration-150 hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:scale-90 active:bg-white/20 sm:size-10.5";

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
  subtitleLabel: string;
  subtitleOn: boolean;
  qualityLabel: string;
  hasQuality: boolean;
  isFullscreen: boolean;
  menu: PlayerMenuKind | null;
  /** "En çok izlenen kısımlar": 100 dilimin 0-1 yoğunluğu. */
  heat: number[];
  roomActive: boolean;
  roomChatOpen?: boolean;
  onOpenRoom: () => void;
  onToggleRoomChat?: () => void;
  onTogglePlay: () => void;
  onSeek: (value: number) => void;
  onToggleMute: () => void;
  onVolume: (value: number) => void;
  onToggleMenu: (kind: PlayerMenuKind) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  /** Kontrol çubuğu üzerindeyken gizlenme durur. */
  onControlsEnter: () => void;
  /** Çubuktan çıkınca gizlenme sayacı yeniden başlar. */
  onControlsLeave: () => void;
}

/**
 * Oynatıcının alt çubuğu — yüzen cam panel.
 *
 * İlerleme çizgisinde sürükleme sırasında sarma isteği her pikselde gönderilmez; hedef konum
 * bırakınca tek seferde uygulanır. Böylece ileri/geri sarma sırasında oynatma kilitlenmez.
 * Solda oynat/duraklat ve zaman; sağda kalite, altyazı, oda, ayarlar, PiP, ses ve tam ekran var.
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
  qualityLabel,
  hasQuality,
  isFullscreen,
  menu,
  heat,
  roomActive,
  roomChatOpen,
  onOpenRoom,
  onToggleRoomChat,
  onTogglePlay,
  onSeek,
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
    <div
      aria-hidden={!controlled}
      className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-14 transition-opacity duration-200 sm:px-4 sm:pb-3 sm:pt-20 ${
        controlled ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onPointerEnter={onControlsEnter}
      onPointerLeave={onControlsLeave}
    >
      <div className="rounded-2xl border border-white/10 bg-black/50 px-2.5 pb-2 pt-3 shadow-[0_18px_50px_rgba(0,0,0,.55)] backdrop-blur-xl sm:px-3.5 sm:pb-2.5">
        {/* İlerleme çizgisi + izlenme yoğunluğu */}
        <div className="group/bar relative mb-2 h-1.5 w-full rounded-full bg-white/15 sm:mb-2.5">
          {heat.length === 100 && duration > 0 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-full flex h-4 items-end gap-px overflow-hidden opacity-60"
            >
              {heat.map((value, index) => (
                <span
                  key={index}
                  className="min-w-0 flex-1 rounded-t-sm bg-gradient-to-t from-primary/70 to-primary/5"
                  style={{ height: `${Math.max(value * 100, 4)}%` }}
                />
              ))}
            </div>
          ) : null}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white/25"
            style={{ width: `${bufferedPercent}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-primary/80 shadow-[0_0_14px_oklch(from_var(--primary)_l_c_h_/_0.45)]"
            style={{ width: `${shownProgress}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgba(0,0,0,.35),0_0_12px_rgba(255,255,255,.35)] transition-transform duration-150 group-hover/bar:scale-125"
            style={{ left: `${shownProgress}%` }}
          />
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
            className="absolute inset-x-0 -top-4 z-10 h-9 w-full cursor-pointer touch-none appearance-none bg-transparent opacity-0"
          />
        </div>

        <div className="flex items-center gap-0.5 text-white sm:gap-1">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? "Duraklat" : "Oynat"}
            className={BTN}
          >
            {playing ? (
              <Pause className="size-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="size-5 translate-x-px fill-current" aria-hidden="true" />
            )}
          </button>

          <span className="ml-0.5 shrink-0 rounded-full bg-white/8 px-2 py-1 text-[0.68rem] font-semibold tabular-nums text-white/85 sm:ml-1 sm:text-[0.72rem]">
            {formatTime(shownTime)} <span className="text-white/40">/</span> {formatTime(duration)}
          </span>

          <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-1">
            {hasQuality ? (
              <button
                type="button"
                onClick={() => onToggleMenu("quality")}
                aria-label={`Kalite: ${qualityLabel}`}
                className={`press inline-flex h-8 items-center rounded-full border border-white/10 bg-white/8 px-2.5 text-[0.68rem] font-bold text-white/95 transition-colors hover:bg-white/15 sm:h-9 sm:text-xs ${
                  menu === "quality" ? "bg-white/20" : ""
                }`}
              >
                {qualityLabel}
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onToggleMenu("subtitles")}
              aria-label="Altyazı"
              className={`${BTN} ${menu === "subtitles" ? "bg-white/20" : ""}`}
            >
              <Captions className="size-5" aria-hidden="true" />
            </button>

            {roomActive ? (
              <button
                type="button"
                onClick={onToggleRoomChat}
                aria-label={roomChatOpen ? "Sohbeti gizle" : "Sohbeti göster"}
                title={roomChatOpen ? "Sohbeti gizle" : "Sohbeti göster"}
                className={`relative ${BTN} ${roomChatOpen ? "bg-primary/25 text-primary" : ""}`}
              >
                <MessageSquare className="size-5" aria-hidden="true" />
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" aria-hidden="true" />
              </button>
            ) : null}
            {/* Oda paneli kapatıldıktan sonra da yeniden açılabilmeli (ayrılma, ayarlar, davet). */}
            <button
              type="button"
              onClick={onOpenRoom}
              aria-label="Oda ile izle"
              title="Oda ile izle"
              className={`${BTN} ${roomActive ? "text-primary" : ""}`}
            >
              <Users className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onToggleMenu("settings")}
              aria-label="Ayarlar"
              className={`${BTN} ${menu === "settings" ? "bg-white/20" : ""}`}
            >
              <Settings className="size-5" aria-hidden="true" />
            </button>

            <button type="button" onClick={onTogglePip} aria-label="Küçük pencere" className={`${BTN} hidden sm:grid`}>
              <PictureInPicture2 className="size-5" aria-hidden="true" />
            </button>

            {/* Ses: dar ekranda yalnızca sessiz aç/kapat, geniş ekranda kaydırıcı */}
            <div className="group/vol hidden items-center sm:flex">
              <button type="button" onClick={onToggleMute} aria-label={muted ? "Sesi aç" : "Sesi kapat"} className={BTN}>
                <VolumeIcon className="size-5" aria-hidden="true" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(event) => onVolume(Number(event.target.value))}
                aria-label="Ses düzeyi"
                className="h-1 w-0 cursor-pointer appearance-none rounded-full bg-white/30 opacity-0 transition-all duration-200 group-hover/vol:w-16 group-hover/vol:opacity-100 [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
              />
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`${BTN} sm:hidden`}
            >
              <VolumeIcon className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Tam ekrandan çık" : "Tam ekran"}
              className={BTN}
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
    </div>
  );
}
