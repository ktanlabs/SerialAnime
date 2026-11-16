import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Play, Star } from "lucide-react";
import type { SpotlightItem } from "@serialanime/app-core";
import { formatScore, statusLabel } from "@serialanime/app-core";

/** Vitrin: sitenin ana sayfasındaki manşet kayıtları, gerçek banner/kapak görselleriyle. */
export function Spotlight({ items }: { items: SpotlightItem[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), 7000);
    return () => window.clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;
  const active = items[Math.min(index, items.length - 1)];
  if (!active) return null;
  const image = active.bannerUrl ?? active.coverUrl;

  return (
    <section className="hero" aria-roledescription="vitrin">
      <div className="hero__media" aria-hidden="true">
        {image ? <img className="hero__img" src={image} alt="" loading="eager" decoding="async" referrerPolicy="no-referrer" /> : null}
        <div className="hero__scrim" />
      </div>
      <div className="hero__content">
        <span className="hero__eyebrow">{statusLabel(active.status)}</span>
        <h2 className="hero__title">{active.title}</h2>
        <div className="hero__meta">
          {active.averageScore !== null ? (
            <span className="hero__score">
              <Star size={13} fill="currentColor" /> {formatScore(active.averageScore)}
            </span>
          ) : null}
          {active.seasonYear ? <span>{active.seasonYear}</span> : null}
          {active.format ? <span>{active.format}</span> : null}
          {active.episodes ? <span>{active.episodes} bölüm</span> : null}
        </div>
        {active.synopsis ? <p className="hero__synopsis">{active.synopsis}</p> : null}
        <div className="hero__actions">
          <Link className="btn btn--primary press" to={`/anime/${active.slug}`}>
            <Play size={16} fill="currentColor" /> İncele
          </Link>
          <Link className="btn btn--ghost press" to={`/izle/${active.slug}/1`}>
            1. bölüm
          </Link>
        </div>
      </div>
      {items.length > 1 ? (
        <div className="hero__dots">
          {items.map((item, dotIndex) => (
            <button
              key={item.id}
              type="button"
              className={dotIndex === index ? "hero__dot is-active" : "hero__dot"}
              aria-label={`${item.title} vitrinine geç`}
              onClick={() => setIndex(dotIndex)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
