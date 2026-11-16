import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, formatScore, seasonLabel, statusLabel, useQuery } from "@serialanime/app-core";
import { TvCard, TvRail } from "../components/Rail";

/** Ana sayfa: `/api/app/home` — vitrin, kaldığın yer, sezon, trend, yeni eklenenler. */
export function Home() {
  const navigate = useNavigate();
  const { data, error, refresh } = useQuery("home", () => api.home(), { maxAgeMs: 30_000 });
  const [index, setIndex] = useState(0);

  const spotlight = data?.spotlight ?? [];
  useEffect(() => {
    if (spotlight.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % spotlight.length), 9000);
    return () => window.clearInterval(timer);
  }, [spotlight.length]);

  if (error && !data) {
    return (
      <div className="tv-screen">
        <div className="tv-empty">
          <h1 className="tv-page-title">Bağlantı sorunu</h1>
          <p className="tv-rail__sub">Sitenin sunucusuna ulaşılamadı. Ayarlar &gt; Sunucu adresini kontrol et.</p>
          <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={refresh}>
            Tekrar dene
          </button>
        </div>
      </div>
    );
  }

  const active = spotlight[Math.min(index, Math.max(0, spotlight.length - 1))];
  const art = active?.bannerUrl ?? active?.coverUrl ?? null;

  return (
    <div className="tv-screen">
      {active ? (
        <section className="tv-hero">
          <div
            className="tv-hero__art"
            style={art ? { backgroundImage: `url(${art})`, backgroundSize: "cover", backgroundPosition: "center 22%" } : undefined}
            aria-hidden="true"
          />
          <div className="tv-hero__veil" aria-hidden="true" />
          <div className="tv-hero__body">
            <span className="tv-hero__flag">{statusLabel(active.status)}</span>
            <h1 className="tv-hero__title">{active.title}</h1>
            <p className="tv-hero__meta">
              {[active.seasonYear, active.format, active.episodes ? `${active.episodes} bölüm` : null]
                .filter(Boolean)
                .join(" · ")}
              {active.averageScore !== null ? ` · ★ ${formatScore(active.averageScore)}` : ""}
            </p>
            <div className="tv-hero__actions">
              <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={() => navigate(`/anime/${active.slug}`)}>
                İncele
              </button>
              <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={() => navigate(`/izle/${active.slug}/1`)}>
                1. bölüm
              </button>
            </div>
            {spotlight.length > 1 ? (
              <div className="tv-hero__dots">
                {spotlight.map((item, dotIndex) => (
                  <button
                    key={item.id}
                    type="button"
                    data-focusable
                    aria-label={item.title}
                    className={dotIndex === index ? "is-active" : ""}
                    onClick={() => setIndex(dotIndex)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="tv-rails">
        {data && data.continueWatching.length > 0 ? (
          <TvRail title="İzlemeye devam et" subtitle="Kaldığın bölümden devam">
            {data.continueWatching.map((item) => (
              <TvCard key={item.id} item={item} wide />
            ))}
          </TvRail>
        ) : null}

        {data ? (
          <TvRail title={`${data.season.year} ${seasonLabel(data.season.season)} sezonu`} subtitle="Bu sezonun öne çıkanları">
            {data.seasonItems.map((item) => (
              <TvCard key={item.id} item={item} />
            ))}
          </TvRail>
        ) : null}

        {data ? (
          <TvRail title="Trend" subtitle="Sitede en çok konuşulanlar">
            {data.trending.map((item) => (
              <TvCard key={item.id} item={item} />
            ))}
          </TvRail>
        ) : null}

        {data ? (
          <TvRail title="Yeni eklenenler" subtitle="Kataloğa son girenler">
            {data.newest.map((item) => (
              <TvCard key={item.id} item={item} />
            ))}
          </TvRail>
        ) : null}
      </div>
    </div>
  );
}
