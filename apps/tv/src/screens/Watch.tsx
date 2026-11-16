import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, apiWrite, formatClock, invalidate, PLAYBACK_RATES, useApiBase, useQuery } from "@serialanime/app-core";
import Hls from "hls.js";

function pickSource(sources: { url?: string; src?: string }[] | undefined): string | null {
  if (!sources) return null;
  for (const source of sources) {
    const value = source.url ?? source.src;
    if (value) return value;
  }
  return null;
}

/** TV oynatıcı: kaynak sitenin `/api/player/stream` ucundan gelir; ilerleme `/api/progress`'e yazılır. */
export function Watch() {
  const { slug = "", episode = "1" } = useParams();
  const episodeNumber = Math.max(1, Number(episode) || 1);
  const navigate = useNavigate();
  const base = useApiBase();

  const detailQuery = useQuery(`anime:${slug}`, () => api.anime(slug), { maxAgeMs: 60_000 });
  const anime = detailQuery.data && !detailQuery.data.ageRestricted ? detailQuery.data.anime : null;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const savedRef = useRef(0);

  const [source, setSource] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<"loading" | "ready" | "error" | "pending">("loading");
  const [streamError, setStreamError] = useState<unknown>(null);
  const [rate, setRate] = useState(1);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);

  const absoluteSource = source && !/^https?:\/\//.test(source) ? `${base}${source}` : source;

  useEffect(() => {
    if (!anime) return;
    let cancelled = false;
    let attempts = 0;
    let timer = 0;

    const attempt = async () => {
      attempts += 1;
      try {
        const payload = await api.playerStream(anime.id, episodeNumber);
        if (cancelled) return;
        const picked = pickSource(payload.sources);
        if (picked) {
          setSource(picked);
          setStreamState("ready");
          return;
        }
        setStreamState("pending");
      } catch (error) {
        if (cancelled) return;
        setStreamError(error);
        setStreamState("error");
        return;
      }
      if (attempts >= 10) {
        setStreamState("error");
        setStreamError(new Error("pending"));
        return;
      }
      timer = window.setTimeout(attempt, 3000);
    };

    void attempt();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [anime?.id, episodeNumber]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !absoluteSource) return;
    hlsRef.current?.destroy();
    hlsRef.current = null;

    if (absoluteSource.includes(".m3u8") && !video.canPlayType("application/vnd.apple.mpegurl") && Hls.isSupported()) {
      const hls = new Hls({ maxBufferLength: 30 });
      hls.loadSource(absoluteSource);
      hls.attachMedia(video);
      hlsRef.current = hls;
    } else {
      video.src = absoluteSource;
    }

    return () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [absoluteSource]);

  const saveProgress = useCallback(
    async (force = false) => {
      const video = videoRef.current;
      if (!video || !anime) return;
      const current = video.currentTime;
      const total = Number.isFinite(video.duration) ? video.duration : duration;
      if (!Number.isFinite(current) || current < 1 || !Number.isFinite(total) || total <= 0) return;
      if (!force && Math.abs(current - savedRef.current) < 8) return;
      savedRef.current = current;
      try {
        await apiWrite.saveProgress(anime.id, episodeNumber, current, total);
        invalidate("home");
        invalidate("library");
        invalidate(`anime:${slug}`);
      } catch {
        /* sonraki denemede tekrar */
      }
    },
    [anime?.id, episodeNumber, duration, slug],
  );

  useEffect(() => {
    if (streamState !== "ready") return;
    const timer = window.setInterval(() => void saveProgress(), 10_000);
    return () => {
      window.clearInterval(timer);
      void saveProgress(true);
    };
  }, [streamState, saveProgress]);

  const episodeNumbers = detailQuery.data && !detailQuery.data.ageRestricted ? detailQuery.data.episodeNumbers : [];
  const nextEpisode = episodeNumbers.includes(episodeNumber + 1)
    ? episodeNumber + 1
    : detailQuery.data && !detailQuery.data.ageRestricted && detailQuery.data.anime.episodes && episodeNumber < detailQuery.data.anime.episodes
      ? episodeNumber + 1
      : null;

  return (
    <div className="tv-player">
      <video
        ref={videoRef}
        className="tv-player__video"
        controls
        playsInline
        preload="metadata"
        poster={anime?.bannerUrl ?? anime?.coverUrl ?? undefined}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          setDuration(video.duration);
          video.playbackRate = rate;
          const resume = detailQuery.data && !detailQuery.data.ageRestricted ? detailQuery.data.resumeAt : null;
          if (resume && resume.episodeNumber === episodeNumber && resume.positionSec) video.currentTime = resume.positionSec;
        }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onPause={() => void saveProgress(true)}
        onEnded={() => {
          void saveProgress(true);
          if (nextEpisode) navigate(`/izle/${slug}/${nextEpisode}`, { replace: true });
        }}
      />

      <div className="tv-player__top">
        <div className="tv-player__titles">
          <strong>{anime?.title ?? "Yükleniyor…"}</strong>
          <span>{episodeNumber}. bölüm</span>
        </div>
        <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={() => navigate(`/anime/${slug}`)}>
          Detay
        </button>
      </div>

      {streamState !== "ready" ? (
        <div className="tv-player--empty">
          <div className="tv-empty">
            <strong>{streamState === "pending" ? "Kaynak hazırlanıyor…" : streamState === "error" ? "Oynatılamadı" : "Kaynak alınıyor…"}</strong>
            {streamState === "error" ? <p className="tv-rail__sub">{errorText(streamError)}</p> : <p className="tv-rail__sub">Sitenin oynatıcı servisi bölümü hazırlıyor.</p>}
          </div>
        </div>
      ) : null}

      <div className="tv-player__bottom">
        <div className="tv-player__times tabular">
          {formatClock(position)} / {formatClock(duration)}
        </div>
        <div className="tv-player__controls">
          <button
            type="button"
            data-focusable
            className="tv-btn tv-btn--ghost"
            onClick={() => {
              const video = videoRef.current;
              if (video) video.currentTime = Math.max(0, video.currentTime - 10);
            }}
          >
            ◀ 10 sn
          </button>
          <button
            type="button"
            data-focusable
            className="tv-btn tv-btn--ghost"
            onClick={() => {
              const video = videoRef.current;
              if (video) video.currentTime = video.currentTime + 10;
            }}
          >
            10 sn ▶
          </button>
          <button
            type="button"
            data-focusable
            className="tv-btn tv-btn--ghost"
            onClick={() => {
              const index = PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number]);
              const next = PLAYBACK_RATES[(index + 1) % PLAYBACK_RATES.length]!;
              setRate(next);
              if (videoRef.current) videoRef.current.playbackRate = next;
            }}
          >
            {rate}x hız
          </button>
          {nextEpisode ? (
            <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={() => navigate(`/izle/${slug}/${nextEpisode}`)}>
              {nextEpisode}. bölüm ▶
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function errorText(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code: unknown }).code);
    if (code === "no_source") return "Bu bölüm için oynatılabilir kaynak yok.";
    if (code === "pending") return "Kaynak hazırlanıyor.";
    if (code === "network") return "Sunucuya ulaşılamadı.";
    return `Hata: ${code}`;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Oynatılamadı.";
}
