import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Gauge, ListVideo, MessageCircle, RotateCcw, RotateCw, SkipForward } from "lucide-react";
import Hls from "hls.js";
import {
  ApiError,
  api,
  apiWrite,
  formatClock,
  invalidate,
  PLAYBACK_RATES,
  useApiBase,
  useQuery,
  type CommentDto,
  type PlayerSource,
} from "@serialanime/app-core";
import { Avatar, errorText, Sheet, timeAgo } from "../components/ui";
import { AppBar } from "../components/AppBar";

function pickSource(sources: PlayerSource[] | undefined): string | null {
  if (!sources) return null;
  for (const source of sources) {
    const value = source.url ?? source.src;
    if (value) return value;
  }
  return null;
}

/**
 * Oynatıcı: kaynak sitenin `/api/player/stream` ucundan gelir (imzalı, hak kaydına bağlı).
 * 202 dönerse kaynak hazırlanıyordur; kısa aralıklarla yoklanır. İlerleme `/api/progress`'e
 * yazılır (sitenin %80 tamamlanma kuralı sunucuda uygulanır).
 */
export function WatchScreen() {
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
  const [rate, setRate] = useState<number>(1);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);

  const absoluteSource = useMemo(() => {
    if (!source) return null;
    return /^https?:\/\//.test(source) ? source : `${base}${source}`;
  }, [source, base]);

  /* Kaynak hazırlama: 202 -> 3 sn arayla en fazla 10 deneme. */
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
        if (error instanceof ApiError && error.code === "no_source") {
          setStreamError(error);
          setStreamState("error");
          return;
        }
        setStreamError(error);
      }
      if (attempts >= 10) {
        setStreamState("error");
        setStreamError(new ApiError(0, "pending"));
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

  /* HLS: Safari/PHP doğrudan oynatır, diğerlerinde hls.js. */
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
      // Gereksiz yazmayı azalt: son kayıttan 8 saniyeden az fark varsa atla (zorlanmışsa atlama).
      if (!force && Math.abs(current - savedRef.current) < 8) return;
      savedRef.current = current;
      try {
        await apiWrite.saveProgress(anime.id, episodeNumber, current, total);
        invalidate("home");
        invalidate("library");
        invalidate(`anime:${slug}`);
      } catch {
        /* ağ hatasında sonraki denemede tekrar yazılır */
      }
    },
    [anime?.id, episodeNumber, duration, slug],
  );

  /* 10 saniyede bir + sayfadan ayrılırken ilerleme yaz. */
  useEffect(() => {
    if (streamState !== "ready") return;
    const timer = window.setInterval(() => void saveProgress(), 10_000);
    const onHidden = () => {
      if (document.visibilityState === "hidden") void saveProgress(true);
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHidden);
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
    <div className="watch">
      <header className="watch__bar">
        <button type="button" className="icon-btn press" aria-label="Kapat" onClick={() => navigate(-1)}>
          <ArrowLeft size={20} />
        </button>
        <div className="watch__titles">
          <strong>{anime?.title ?? "Yükleniyor…"}</strong>
          <small>{episodeNumber}. bölüm</small>
        </div>
        <button type="button" className="icon-btn press" aria-label="Bölümler" onClick={() => navigate(`/anime/${slug}`)}>
          <ListVideo size={18} />
        </button>
      </header>

      <div className="watch__stage">
        {streamState === "ready" && absoluteSource ? (
          <video
            ref={videoRef}
            className="watch__video"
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
        ) : (
          <div className="watch__placeholder">
            {streamState === "error" ? (
              <>
                <strong>Oynatılamadı</strong>
                <span>{errorText(streamError)}</span>
              </>
            ) : (
              <>
                <span className="spinner" aria-hidden="true" />
                <strong>{streamState === "pending" ? "Kaynak hazırlanıyor…" : "Kaynak alınıyor…"}</strong>
                <span>Sitenin oynatıcı servisi bölümü hazırlıyor.</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="watch__controls">
        <button type="button" className="btn btn--ghost press" onClick={() => { const v = videoRef.current; if (v) v.currentTime = Math.max(0, v.currentTime - 10); }}>
          <RotateCcw size={15} /> 10 sn
        </button>
        <button type="button" className="btn btn--ghost press" onClick={() => { const v = videoRef.current; if (v) v.currentTime = v.currentTime + 10; }}>
          <RotateCw size={15} /> 10 sn
        </button>
        <button
          type="button"
          className="btn btn--ghost press"
          onClick={() => {
            const index = PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number]);
            const next = PLAYBACK_RATES[(index + 1) % PLAYBACK_RATES.length]!;
            setRate(next);
            if (videoRef.current) videoRef.current.playbackRate = next;
          }}
        >
          <Gauge size={15} /> {rate}x
        </button>
        <button type="button" className="btn btn--ghost press" onClick={() => setCommentsOpen(true)}>
          <MessageCircle size={15} /> Yorumlar
        </button>
        {nextEpisode ? (
          <Link to={`/izle/${slug}/${nextEpisode}`} className="btn btn--primary press">
            <SkipForward size={15} /> {nextEpisode}. bölüm
          </Link>
        ) : null}
      </div>

      <p className="watch__meta">
        {formatClock(position)} / {formatClock(duration)}
        {anime?.slug ? (
          <>
            {" · "}
            <Link to={`/anime/${anime.slug}`}>Detaya git</Link>
          </>
        ) : null}
      </p>

      <CommentsSheet
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        animeId={anime?.id ?? null}
        episode={episodeNumber}
        signedIn={Boolean(detailQuery.data && !detailQuery.data.ageRestricted)}
      />
    </div>
  );
}

/** Bölüm yorumları: sitenin `/api/comments` ucu (animeId + episode). */
function CommentsSheet({
  open,
  onClose,
  animeId,
  episode,
  signedIn,
}: {
  open: boolean;
  onClose: () => void;
  animeId: number | null;
  episode: number;
  signedIn: boolean;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = open && animeId ? `comments:${animeId}:${episode}` : null;
  const query = useQuery(key, () => api.comments(animeId!, episode), { maxAgeMs: 15_000 });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!animeId || text.trim().length === 0) return;
    setSending(true);
    setError(null);
    try {
      await apiWrite.createComment({ animeId, episode, body: text.trim() });
      setText("");
      invalidate(`comments:${animeId}:${episode}`);
      query.refresh();
    } catch (value) {
      setError(errorText(value));
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet open={open} title={`${episode}. bölüm yorumları`} onClose={onClose}>
      {signedIn ? (
        <form className="composer" onSubmit={submit}>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Bölüm hakkında ne düşünüyorsun? (spoiler vermeden)"
            maxLength={1000}
            rows={3}
          />
          <div className="composer__foot">
            <span className="muted tabular">{text.length}/1000</span>
            <button type="submit" className="btn btn--primary press" disabled={sending || text.trim().length === 0}>
              {sending ? "Gönderiliyor…" : "Gönder"}
            </button>
          </div>
          {error ? <p className="auth__error">{error}</p> : null}
        </form>
      ) : null}

      {query.loading && !query.data ? <p className="muted">Yorumlar yükleniyor…</p> : null}
      {query.data && query.data.comments.length === 0 ? <p className="muted">İlk yorumu sen yaz.</p> : null}

      <ul className="comments">
        {(query.data?.comments ?? []).map((comment: CommentDto) => (
          <li key={comment.id} className="comments__item">
            <Avatar name={comment.author.name} image={comment.author.image} size={30} />
            <div>
              <header>
                <strong>{comment.author.username ? `@${comment.author.username}` : comment.author.name}</strong>
                <span className="muted"> · {timeAgo(comment.createdAt)}</span>
              </header>
              <p>{comment.isSpoiler ? "⚠︎ Spoiler içeren yorum" : comment.body}</p>
              <span className="comments__like">♥ {comment.likeCount}</span>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
