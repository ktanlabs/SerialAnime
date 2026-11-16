import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, LIBRARY_FILTERS, LIBRARY_STATUS_LABEL, useQuery } from "@serialanime/app-core";
import { TvCard } from "../components/Rail";

/** Kitaplık: sitenin `/listelerim` verisi (`/api/app/library`). */
export function Library() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const { data, error, loading, refresh } = useQuery(`library:${filter}`, () => api.library(filter), { maxAgeMs: 20_000 });

  return (
    <div className="tv-screen">
      <div className="tv-page-head">
        <div>
          <h1 className="tv-page-title">Kitaplık</h1>
          <p className="tv-rail__sub">{data ? `${data.items.length} kayıt` : "Yükleniyor…"}</p>
        </div>
      </div>

      <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.45rem", padding: "0 0.2rem 1.2rem" }}>
        {LIBRARY_FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            data-focusable
            className={filter === option.value ? "tv-chip is-active" : "tv-chip"}
            onClick={() => setFilter(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {error && !data ? (
        <div className="tv-empty">
          <p className="tv-rail__sub">Kitaplık yüklenemedi.</p>
          <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={refresh}>
            Tekrar dene
          </button>
        </div>
      ) : null}

      {loading && !data ? <p className="tv-end">Yükleniyor…</p> : null}

      {data && data.items.length === 0 ? <p className="tv-end">Bu süzgeçte kayıt yok.</p> : null}

      <div className="tv-grid">
        {(data?.items ?? []).map((item) => (
          <TvCard key={item.id} item={item} />
        ))}
      </div>

      {data && data.items.length > 0 ? (
        <p className="tv-end">
          Kart üzerindeki durum: {(data.items[0] ? LIBRARY_STATUS_LABEL[data.items[0].status ?? "planned"] : "")} · detay için karta tıkla
        </p>
      ) : null}

      {data && data.continueWatching.length > 0 ? (
        <section className="tv-rail">
          <header className="tv-rail__head">
            <h2 className="tv-rail__title">İzlemeye devam et</h2>
          </header>
          <div className="tv-rail__row">
            {data.continueWatching.map((item) => (
              <button
                key={item.id}
                type="button"
                data-focusable
                className="tv-card tv-card--wide"
                onClick={() => navigate(`/izle/${item.slug}/${item.episodeNumber}`)}
              >
                <TvCardWide item={item} />
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

import { Poster } from "@serialanime/app-core";

function TvCardWide({ item }: { item: { id: number; slug: string; title: string; coverUrl: string | null; coverColor: string | null; episodeNumber: number; percent: number } }) {
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: "0.4rem", textAlign: "left" }}>
      <Poster size="wide" item={item} progress={item.percent} />
      <span className="tv-card__caption">
        <span className="tv-card__title">{item.title}</span>
        <span className="tv-card__meta">
          {item.episodeNumber}. bölüm · %{Math.round(item.percent)}
        </span>
      </span>
    </span>
  );
}
