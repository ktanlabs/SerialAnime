import { useEffect, useState } from "react";
import { api, rememberSearch, usePrefs, useQuery } from "@serialanime/app-core";
import { TvCard } from "../components/Rail";

/** Arama: `/api/app/catalog?q=` (sitenin `/api/search` davranışı). */
export function Search() {
  const prefs = usePrefs();
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [term]);

  useEffect(() => {
    if (debounced.length >= 2) rememberSearch(debounced);
  }, [debounced]);

  const enabled = debounced.length >= 2;
  const { data, loading } = useQuery(enabled ? `catalog:q:${debounced}` : null, () => api.catalog({ q: debounced }), { maxAgeMs: 120_000 });

  return (
    <div className="tv-screen">
      <div className="tv-page-head">
        <h1 className="tv-page-title">Ara</h1>
      </div>

      <label className="tv-search-field">
        <span aria-hidden="true">⌕</span>
        <input
          data-focusable
          data-autofocus
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Anime, film, OVA ara (en az 2 karakter)"
          aria-label="Arama"
        />
      </label>

      {!enabled ? (
        <div className="tv-rail__row" style={{ flexWrap: "wrap" }}>
          {prefs.searchHistory.map((entry) => (
            <button key={entry} type="button" data-focusable className="tv-chip" onClick={() => setTerm(entry)}>
              {entry}
            </button>
          ))}
          {prefs.searchHistory.length === 0 ? <p className="tv-rail__sub">Son arama yok. Kumandayla yazmaya başla.</p> : null}
        </div>
      ) : null}

      {loading && !data ? <p className="tv-end">Aranıyor…</p> : null}

      <div className="tv-grid tv-grid--search">
        {(data?.items ?? []).map((item) => (
          <TvCard key={item.id} item={item} />
        ))}
      </div>

      {data && enabled && data.items.length === 0 ? <p className="tv-end">“{debounced}” için sonuç yok.</p> : null}
    </div>
  );
}
