import { useState } from "react";
import { api, FORMAT_OPTIONS, GENRES, SORT_OPTIONS, useQuery } from "@serialanime/app-core";
import { TvCard } from "../components/Rail";

/** Katalog: sitenin `/anime` süzgeçleri (tür/biçim/sıralama) ve sayfalama. */
export function Browse() {
  const [genre, setGenre] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [sort, setSort] = useState<string | null>("popularity");
  const [page, setPage] = useState(1);

  const { data, loading, error, refresh } = useQuery(
    `catalog:${genre ?? "-"}:${format ?? "-"}:${sort}:${page}`,
    () => api.catalog({ tur: genre, bicim: format, sirala: sort, sayfa: page }),
    { maxAgeMs: 60_000 },
  );

  function pick(setter: (value: string | null) => void, value: string | null) {
    setter(value);
    setPage(1);
  }

  return (
    <div className="tv-screen">
      <div className="tv-page-head">
        <div>
          <h1 className="tv-page-title">Keşfet</h1>
          <p className="tv-rail__sub">Katalog sitenin veritabanından gelir; 18+ kayıtlar hesabının ayarına göre gizlenir.</p>
        </div>
        <span className="tv-page-count">{data ? `sayfa ${data.page}` : ""}</span>
      </div>

      <div className="tv-filters">
        <div className="tv-filter-group">
          <span className="tv-rail__title" style={{ fontSize: "0.9rem" }}>Tür</span>
          <div className="tv-rail__row" style={{ padding: "0.2rem 0 0.6rem" }}>
            <button type="button" data-focusable className={genre === null ? "tv-chip is-active" : "tv-chip"} onClick={() => pick(setGenre, null)}>
              Tümü
            </button>
            {GENRES.map((option) => (
              <button
                key={option.value}
                type="button"
                data-focusable
                className={genre === option.value ? "tv-chip is-active" : "tv-chip"}
                onClick={() => pick(setGenre, option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="tv-filter-group">
          <span className="tv-rail__title" style={{ fontSize: "0.9rem" }}>Biçim</span>
          <div className="tv-rail__row" style={{ padding: "0.2rem 0 0.6rem" }}>
            <button type="button" data-focusable className={format === null ? "tv-chip is-active" : "tv-chip"} onClick={() => pick(setFormat, null)}>
              Hepsi
            </button>
            {FORMAT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                data-focusable
                className={format === option.value ? "tv-chip is-active" : "tv-chip"}
                onClick={() => pick(setFormat, option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="tv-filter-group">
          <span className="tv-rail__title" style={{ fontSize: "0.9rem" }}>Sıralama</span>
          <div className="tv-rail__row" style={{ padding: "0.2rem 0 0.6rem" }}>
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                data-focusable
                className={sort === option.value ? "tv-chip is-active" : "tv-chip"}
                onClick={() => pick(setSort, option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && !data ? (
        <div className="tv-empty">
          <p className="tv-rail__sub">Katalog yüklenemedi.</p>
          <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={refresh}>
            Tekrar dene
          </button>
        </div>
      ) : null}

      <div className="tv-grid">
        {(data?.items ?? []).map((item) => (
          <TvCard key={item.id} item={item} />
        ))}
      </div>

      {data && data.items.length === 0 ? <p className="tv-end">Bu süzgeçlerle kayıt bulunamadı.</p> : null}

      <div style={{ display: "flex", gap: "0.6rem", justifyContent: "center", padding: "2rem 0" }}>
        {page > 1 ? (
          <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={() => setPage((value) => value - 1)}>
            Önceki sayfa
          </button>
        ) : null}
        {data?.hasMore || loading ? (
          <button type="button" data-focusable className="tv-btn tv-btn--primary" disabled={loading} onClick={() => setPage((value) => value + 1)}>
            {loading ? "Yükleniyor…" : "Sonraki sayfa"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
