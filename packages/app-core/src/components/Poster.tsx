import { useMemo, useState, type CSSProperties } from "react";
import { artworkFor, artworkStyle, clampText, monogram } from "../artwork";
import { formatScore } from "../format";

/** Posterin ihtiyaç duyduğu en küçük kart alanı (site `AnimeCardData` ile uyumlu). */
export interface PosterItem {
  id: number;
  title: string;
  format?: string | null;
  seasonYear?: number | null;
  averageScore?: number | null;
  coverUrl?: string | null;
  coverColor?: string | null;
  episodes?: number | null;
  slug?: string;
}

export type PosterSize = "rail" | "grid" | "large" | "wide";

export interface PosterProps {
  item: PosterItem;
  size?: PosterSize;
  /** 0–100 arası izleme yüzdesi. */
  progress?: number | null;
  className?: string;
  style?: CSSProperties;
  showScore?: boolean;
  showBadge?: boolean;
}

const SIZE_CLASS: Record<PosterSize, string> = {
  rail: "poster poster--rail",
  grid: "poster poster--grid",
  large: "poster poster--large",
  wide: "poster poster--wide",
};

/**
 * Kapak: sunucudan gelen gerçek görsel (`coverUrl`). Görsel yoksa ya da yüklenemezse
 * başlıktan türetilen tipografik kapak çizilir (site kapağı olmayan kayıtlar için).
 */
export function Poster({ item, size = "grid", progress, className, style, showScore = true, showBadge = true }: PosterProps) {
  const [failed, setFailed] = useState(false);
  const art = useMemo(() => artworkFor(`${item.id}:${item.title}`), [item.id, item.title]);
  const artStyle = useMemo(() => artworkStyle(art), [art]);
  const mono = useMemo(() => monogram(item.title), [item.title]);
  const cover = item.coverUrl && !failed ? item.coverUrl : null;
  const tint: CSSProperties | undefined = item.coverColor ? { backgroundColor: item.coverColor } : undefined;

  return (
    <div className={[SIZE_CLASS[size], className].filter(Boolean).join(" ")} style={{ ...tint, ...style }}>
      {cover ? (
        <>
          <img
            className="poster__img"
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
          <div className="poster__shade" aria-hidden="true" />
        </>
      ) : (
        <>
          <div className="poster__art" style={artStyle} />
          <div className="poster__mono" aria-hidden="true">{mono}</div>
          <div className="poster__grain" aria-hidden="true" />
        </>
      )}
      {showBadge && item.format ? <span className="poster__badge">{item.format === "TV_SHORT" ? "KISA" : item.format}</span> : null}
      {showScore && item.averageScore !== null && item.averageScore !== undefined ? (
        <span className="poster__score">
          <span aria-hidden="true">★</span>
          {formatScore(item.averageScore)}
        </span>
      ) : null}
      <div className="poster__body">
        <span className="poster__title">{clampText(item.title, 64)}</span>
        <span className="poster__meta">{[item.seasonYear, item.format].filter(Boolean).join(" · ") || "—"}</span>
      </div>
      {typeof progress === "number" && progress > 0 ? (
        <div className="poster__progress" aria-hidden="true">
          <span style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

export function PosterSkeleton({ size = "grid" }: { size?: PosterSize }) {
  return (
    <div
      className={["skeleton", SIZE_CLASS[size].replace("poster", "skeleton")].join(" ")}
      style={{ aspectRatio: size === "wide" ? "16 / 9" : "2 / 3" }}
    />
  );
}
