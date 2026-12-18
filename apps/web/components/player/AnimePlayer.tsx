"use client";

import { useState } from "react";
import { Maximize2, MessageCircle, Pause, Play, X } from "lucide-react";
import { PlayerControls } from "@/components/player/PlayerControls";
import { PlayerMenus } from "@/components/player/PlayerMenus";
import { PlayerSurface } from "@/components/player/PlayerSurface";
import { RoomBubbles, RoomChat, WatchRoomPanel } from "@/components/player/WatchRoomPanel";
import { useWatchRoom } from "@/lib/player/room-client";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import { cn } from "@/lib/core/cn";
import { usePlayerEngine, type PlayerSourceInfo } from "@/components/player/usePlayerEngine";

export type { PlayerSourceInfo } from "@/components/player/usePlayerEngine";

interface AnimePlayerProps {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
  onSourcesChange?: (sources: PlayerSourceInfo[]) => void;
  sourceRequest?: { index: number; tick: number } | null;
  nextEpisode?: { number: number; href: string } | null;
  pageHref?: string;
  mini?: boolean;
  onCloseMini?: () => void;
  onReturn?: () => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
}

/**
 * SerialAnime video oynatıcısı kabuğu.
 * Sade, kenardan kenara tam duyarlı tasarım; oda sohbeti ve mini mod destekli.
 */
export function AnimePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
  onSourcesChange,
  sourceRequest,
  nextEpisode = null,
  pageHref,
  mini = false,
  onCloseMini,
  onReturn,
  onFullscreenChange,
}: AnimePlayerProps) {
  const roomCtx = useWatchRoomContext();
  const engine = usePlayerEngine({
    animeId,
    episodeNumber,
    signedIn,
    initialPositionSec,
    onSourcesChange,
    sourceRequest,
    nextEpisode,
    videoRef: roomCtx?.videoRef ?? undefined,
    onFullscreenChange,
  });

  const [initialRoomCode] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const code = new URLSearchParams(window.location.search).get("oda");
    return code ? code.trim().toUpperCase() : null;
  });

  const localRoom = useWatchRoom({
    videoRef: engine.videoRef,
    signedIn: signedIn && !roomCtx,
    initialCode: roomCtx ? null : initialRoomCode,
  });
  const room = roomCtx?.room ?? localRoom;
  const [localRoomPanel, setLocalRoomPanel] = useState(false);
  const roomPanel = roomCtx ? roomCtx.panelOpen : localRoomPanel;
  const setRoomPanel = roomCtx ? roomCtx.setPanelOpen : setLocalRoomPanel;

  const {
    shellRef,
    prefs,
    playing,
    muted,
    volume,
    currentTime,
    duration,
    levels,
    levelIndex,
    menu,
    setMenu,
    isFullscreen,
    activeSubtitle,
    healthySources,
    subtitleOptions,
    progress,
    bufferedPercent,
    controlled,
    sourceIndex,
    handleKeyDown,
    handleHover,
    handlePointerDown,
    handlePointerUp,
    endHold,
    showControls,
    keepControls,
    releaseControls,
    togglePlay,
    seekTo,
    skipBy,
    toggleMute,
    changeVolume,
    togglePip,
    toggleFullscreen,
    selectLevel,
    selectSubtitle,
    selectSource,
    updatePrefs,
  } = engine;

  const sharePath =
    pageHref || (typeof window !== "undefined" ? `${window.location.pathname}` : "");
  const slugMatch = sharePath.match(/^\/anime\/([^/]+)\//)?.[1];
  const roomAnime = slugMatch
    ? {
        id: animeId,
        slug: slugMatch,
        title,
        coverUrl: posterUrl,
        episodes: null,
        seasonYear: null,
      }
    : null;

  const openRoom = () => {
    setRoomPanel(true);
    setMenu(null);
  };

  return (
    <div
      ref={shellRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerMove={handleHover}
      onPointerUp={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onPointerEnter={handleHover}
      onFocus={showControls}
      aria-label={`${title} ${episodeNumber}. bölüm oynatıcısı`}
      className={cn(
        "group/player relative select-none overflow-hidden bg-black outline-none touch-manipulation [&::backdrop]:bg-black",
        mini
          ? "aspect-video w-full"
          : isFullscreen
            ? "fixed inset-0 z-[100] h-[100dvh] w-screen max-h-none max-w-none aspect-auto rounded-none"
            : "aspect-video w-full focus-visible:ring-2 focus-visible:ring-primary [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:max-w-none [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none",
      )}
    >
      <PlayerSurface
        engine={engine}
        title={title}
        episodeNumber={episodeNumber}
        posterUrl={posterUrl}
        nextEpisode={nextEpisode}
      />

      {!mini ? (
        <>
          <PlayerMenus
            menu={menu}
            onClose={() => setMenu(null)}
            sources={healthySources}
            sourceIndex={sourceIndex}
            onSelectSource={selectSource}
            levels={levels}
            levelIndex={levelIndex}
            onSelectLevel={selectLevel}
            subtitleOptions={subtitleOptions}
            activeSubtitle={activeSubtitle}
            onSelectSubtitle={selectSubtitle}
            prefs={prefs}
            onUpdatePrefs={updatePrefs}
            onOpenRoom={openRoom}
          />

          <PlayerControls
            title={title}
            episodeNumber={episodeNumber}
            controlled={controlled}
            progress={progress}
            bufferedPercent={bufferedPercent}
            currentTime={currentTime}
            duration={duration}
            playing={playing}
            muted={muted}
            volume={volume}
            seekStep={prefs.seekStep}
            subtitleOn={activeSubtitle !== -1}
            isFullscreen={isFullscreen}
            menu={menu}
            roomActive={Boolean(room.code)}
            roomChatOpen={room.chatOpen}
            onOpenRoom={openRoom}
            onToggleRoomChat={() => room.setChatOpen((value) => !value)}
            onTogglePlay={togglePlay}
            onSeek={seekTo}
            onSkipBy={skipBy}
            onToggleMute={toggleMute}
            onVolume={changeVolume}
            onToggleMenu={(kind) => setMenu(menu === kind ? null : kind)}
            onTogglePip={togglePip}
            onToggleFullscreen={toggleFullscreen}
            onControlsEnter={keepControls}
            onControlsLeave={releaseControls}
          />

          <RoomBubbles room={room} />

          {room.code && room.room?.chatEnabled && room.chatOpen ? (
            <div className="absolute inset-x-2 bottom-16 z-30 flex max-h-[58%] min-h-0 flex-col overflow-hidden rounded-lg bg-black/82 ring-1 ring-white/10 backdrop-blur-md sm:inset-x-auto sm:bottom-20 sm:right-4 sm:top-14 sm:max-h-none sm:w-[min(19rem,78%)]">
              <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-2">
                <span className="text-xs font-semibold text-white/75">Oda sohbeti</span>
                <button
                  type="button"
                  onClick={() => room.setChatOpen(false)}
                  aria-label="Sohbeti gizle"
                  className="grid size-8 place-items-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
              <RoomChat room={room} disabled={!room.room?.chatEnabled} />
            </div>
          ) : null}

          {room.code && room.room?.chatEnabled && !room.bubblesVisible ? (
            <button
              type="button"
              onClick={() => room.setBubblesVisible(true)}
              aria-label="Sohbet balonlarını göster"
              className="absolute left-3 top-3 z-40 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-black/65 px-2.5 text-xs font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-black/80 sm:left-5 sm:top-12"
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              Sohbet
            </button>
          ) : null}

          <WatchRoomPanel
            open={roomPanel}
            onClose={() => setRoomPanel(false)}
            room={room}
            animeId={animeId}
            episodeNumber={episodeNumber}
            title={title}
            signedIn={signedIn}
            sharePath={sharePath}
            anime={roomAnime}
          />
        </>
      ) : (
        <div className="absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-b from-black/70 via-transparent to-black/80 p-2">
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-1 min-w-0 px-1 pt-0.5 text-xs font-semibold text-white drop-shadow">
              {title} · {episodeNumber}. Bölüm
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onReturn}
                aria-label="Ana oynatıcıya dön"
                className="grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onCloseMini}
                aria-label="Mini oynatıcıyı kapat"
                className="grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                togglePlay();
              }}
              aria-label={playing ? "Duraklat" : "Oynat"}
              className="grid size-9 place-items-center rounded-full bg-white/92 text-black shadow transition-transform active:scale-95"
            >
              {playing ? (
                <Pause className="size-4 fill-current" aria-hidden="true" />
              ) : (
                <Play className="size-4 translate-x-px fill-current" aria-hidden="true" />
              )}
            </button>
            {room.code ? (
              <span className="text-[11px] font-medium text-white/85 drop-shadow">
                Oda · {room.code}
              </span>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
