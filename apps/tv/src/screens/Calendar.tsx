import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, SEASON_OPTIONS, seasonLabel, useQuery } from "@serialanime/app-core";
import { TvCard } from "../components/Rail";

/** Takvim: sezon kataloğu + yaklaşan iki haftanın yayın programı (site `/takvim`). */
export function Calendar() {
  const navigate = useNavigate();
  const [season, setSeason] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const { data, refresh } = useQuery(`calendar:${season ?? "current"}:${year ?? "current"}`, () => api.calendar(season, year), { maxAgeMs: 120_000 });

  return (
    <div className="tv-screen">
      <div className="tv-page-head">
        <div>
          <h1 className="tv-page-title">Takvim</h1>
          <p className="tv-rail__sub">
            {data ? `${seasonLabel(data.selected.season)} ${data.selected.year}` : "Yükleniyor…"} · yaklaşan iki hafta
          </p>
        </div>
        <div className="tv-rail__row" style={{ padding: 0, gap: "0.4rem" }}>
          {SEASON_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              data-focusable
              className={data?.selected.season === option.value ? "tv-chip is-active" : "tv-chip"}
              onClick={() => {
                setSeason(option.value);
                setYear(data?.selected.year ?? new Date().getFullYear());
              }}
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            data-focusable
            className="tv-btn tv-btn--ghost"
            onClick={() => {
              setSeason(null);
              setYear(null);
            }}
          >
            Bu sezon
          </button>
        </div>
      </div>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Yayın programı</h2>
          <p className="tv-rail__sub">{data?.airing.length ?? 0} bölüm planlı</p>
        </header>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {(data?.airing ?? []).slice(0, 24).map((entry) => (
            <button
              key={`${entry.animeId}-${entry.episode}-${entry.airingAt}`}
              type="button"
              data-focusable
              className="tv-episode"
              onClick={() => navigate(`/anime/${entry.slug}`)}
            >
              <span className="tabular">{new Date(entry.airingAt).toLocaleString("tr-TR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <span>
                {entry.title} · {entry.episode}. bölüm
              </span>
            </button>
          ))}
          {data && data.airing.length === 0 ? <p className="tv-rail__sub">Bu aralıkta planlanmış yayın yok.</p> : null}
        </div>
      </section>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Sezon kataloğu</h2>
          <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={refresh}>
            Yenile
          </button>
        </header>
        <div className="tv-grid">
          {(data?.items ?? []).map((item) => (
            <TvCard key={item.id} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
