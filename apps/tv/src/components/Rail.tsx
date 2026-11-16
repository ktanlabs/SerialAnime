import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Poster, type PosterItem } from "@serialanime/app-core";

/** TV kartı: kumandayla odaklandığında büyür, OK ile detaya gider. */
export function TvCard({ item, progress, wide }: { item: PosterItem; progress?: number; wide?: boolean }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-focusable
      className={["tv-card", wide ? "tv-card--wide" : ""].join(" ")}
      onClick={() => navigate(`/anime/${item.slug ?? item.id}`)}
      aria-label={item.title}
    >
      <Poster item={item} size={wide ? "wide" : "rail"} progress={progress} />
      <span className="tv-card__caption">
        <span className="tv-card__title">{item.title}</span>
        <span className="tv-card__meta">
          {item.seasonYear ?? "—"} · {item.episodes ?? "?"} bölüm
        </span>
      </span>
    </button>
  );
}

export function TvRail({ title, subtitle, children, action }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="tv-rail">
      <header className="tv-rail__head">
        <div>
          <h2 className="tv-rail__title">{title}</h2>
          {subtitle ? <p className="tv-rail__sub">{subtitle}</p> : null}
        </div>
        {action}
      </header>
      <div className="tv-rail__row">{children}</div>
    </section>
  );
}
