"use client";

import { useCallback, useEffect, useRef } from "react";

const EMBED_ORIGIN = "https://embed.vidrift.net";
const BRAND = "Serial Anime";
const BRAND_COLOR = "00d1b2";
const SAVE_INTERVAL_MS = 15_000;

interface VidriftPlayerProps {
  animeId: number;
  anilistId: number;
  episodeNumber: number;
  title: string;
  /** Yükleme kartının arkasındaki görsel (https). Yoksa Vidrift kendi görselini kullanır. */
  posterUrl: string | null;
  /** Yükleme kartındaki logo ve oynatma sırasındaki filigran (https). */
  logoUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
}

interface PlayerMessage {
  type?: unknown;
  currentTime?: unknown;
  duration?: unknown;
  anilist?: { id?: unknown; episode?: unknown } | null;
}

/** Anime, AniList kimliğiyle oynatılır: `embed/anilist/{id}/{bölüm}` (Vidrift TMDB karşılığını kendi bulur). */
function buildEmbedUrl(anilistId: number, episodeNumber: number, title: string, posterUrl: string | null, logoUrl: string | null) {
  const params = new URLSearchParams({ title, brand: BRAND, brandColor: BRAND_COLOR });
  if (logoUrl) {
    params.set("brandLogo", logoUrl);
    params.set("watermark", "1");
  }
  if (posterUrl) params.set("poster", posterUrl);
  params.set("hide", "server,lock");
  params.set("uiScale", "0.85");
  return `${EMBED_ORIGIN}/embed/anilist/${anilistId}/${episodeNumber}?${params.toString()}`;
}

/**
 * Vidrift gömülü oynatıcısı (iframe). Kaynak seçimi, altyazı, kalite ve sonraki bölüm oynatıcının içinde.
 * Sayfa yalnızca iki şey yapar: kaldığı yeri `vidrift:resume` ile bildirir ve `vidrift:progress`
 * mesajlarından ilerlemeyi kaydeder. Çerçeveye `sandbox` EKLENMEZ — sandbox'lı çerçeve oynatamaz.
 */
export function VidriftPlayer({
  animeId,
  anilistId,
  episodeNumber,
  title,
  posterUrl,
  logoUrl,
  signedIn,
  initialPositionSec,
}: VidriftPlayerProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const positionRef = useRef(initialPositionSec);
  const durationRef = useRef(0);
  const episodeRef = useRef(episodeNumber);
  const lastSavedRef = useRef(0);

  const persist = useCallback(() => {
    const positionSec = Math.floor(positionRef.current);
    const durationSec = Math.floor(durationRef.current);
    if (!signedIn || positionSec < 1 || durationSec <= 1) return;
    void fetch("/api/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ animeId, episode: episodeRef.current, positionSec, durationSec }),
    }).catch(() => undefined);
    lastSavedRef.current = Date.now();
  }, [animeId, signedIn]);

  /* Oynatıcıdan gelen ilerleme/pause/bitiş mesajları: kaldığı yer sunucuya yazılır. */
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== EMBED_ORIGIN) return;
      const data = event.data as PlayerMessage | null;
      if (!data || typeof data.type !== "string") return;
      if (data.type !== "vidrift:progress" && data.type !== "vidrift:paused" && data.type !== "vidrift:ended") return;

      if (typeof data.currentTime === "number") positionRef.current = data.currentTime;
      if (typeof data.duration === "number") durationRef.current = data.duration;
      // Oynatıcı kendi içinde sonraki bölüme geçmiş olabilir; mesajdaki bölüm numarası esastır.
      const playedEpisode = data.anilist?.episode;
      if (typeof playedEpisode === "number" && Number.isInteger(playedEpisode) && playedEpisode > 0) {
        episodeRef.current = playedEpisode;
      }
      if (data.type === "vidrift:ended" || Date.now() - lastSavedRef.current >= SAVE_INTERVAL_MS) persist();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [persist]);

  /* Sekme gizlenince / bileşen kalkarken kaydet (mobilde uygulama değiştirme). */
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") persist();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      persist();
    };
  }, [persist]);

  function handleLoad() {
    // Vidrift, videoyu hazır olmadan gelen resume mesajını kuyruğa alır.
    if (initialPositionSec <= 5) return;
    frameRef.current?.contentWindow?.postMessage(
      { type: "vidrift:resume", currentTime: initialPositionSec },
      EMBED_ORIGIN,
    );
  }

  return (
    <div className="aspect-video w-full overflow-hidden bg-black sm:rounded-card">
      <iframe
        ref={frameRef}
        src={buildEmbedUrl(anilistId, episodeNumber, title, posterUrl, logoUrl)}
        title={`${title} — ${episodeNumber}. bölüm`}
        onLoad={handleLoad}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="size-full border-0"
      />
    </div>
  );
}
