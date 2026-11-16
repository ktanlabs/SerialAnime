import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { api, Poster, PosterSkeleton, rememberSearch, usePrefs, useQuery } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { EmptyState } from "@serialanime/app-core";
import { ErrorState, Screen } from "../components/ui";

/**
 * Arama: sitenin `/api/search` davranışıyla aynı (`/api/app/catalog?q=`).
 * Sorgu 2 karakterden kısa olduğunda istek atılmaz; son aramalar cihazda tutulur.
 */
export function SearchScreen() {
  const navigate = useNavigate();
  const prefs = usePrefs();
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [term]);

  useEffect(() => {
    if (debounced.length >= 2) rememberSearch(debounced);
  }, [debounced]);

  const enabled = debounced.length >= 2;
  const { data, error, loading, refresh } = useQuery(
    enabled ? `catalog:q:${debounced}` : null,
    () => api.catalog({ q: debounced }),
    { maxAgeMs: 120_000 },
  );

  return (
    <Screen>
      <AppBar
        title="Ara"
        back
        leading={
          <form
            className="searchbar"
            onSubmit={(event) => {
              event.preventDefault();
              if (enabled) navigate(`/ara`);
            }}
          >
            <Search size={17} aria-hidden="true" />
            <input
              autoFocus
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Anime, film, OVA ara"
              aria-label="Arama"
              enterKeyHint="search"
            />
            {term ? (
              <button type="button" className="icon-btn press" aria-label="Temizle" onClick={() => setTerm("")}>
                <X size={16} />
              </button>
            ) : null}
          </form>
        }
      />

      {!enabled ? (
        <div className="block">
          <div className="block__head">
            <h2>Son aramalar</h2>
          </div>
          {prefs.searchHistory.length > 0 ? (
            <div className="chips chips--wrap">
              {prefs.searchHistory.map((entry) => (
                <Chip key={entry} onClick={() => setTerm(entry)}>
                  {entry}
                </Chip>
              ))}
            </div>
          ) : (
            <p className="muted">Aramaya başlamak için en az 2 karakter yaz.</p>
          )}
        </div>
      ) : null}

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}

      {loading && !data ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, index) => (
            <PosterSkeleton key={index} size="grid" />
          ))}
        </div>
      ) : null}

      {data && enabled ? (
        data.items.length === 0 ? (
          <EmptyState title="Bulunamadı" description={`"${debounced}" için sonuç yok.`} />
        ) : (
          <>
            <p className="muted" style={{ padding: "0 0 0.5rem" }}>
              {data.items.length} sonuç
            </p>
            <div className="grid">
              {data.items.map((item) => (
                <Link key={item.id} to={`/anime/${item.slug}`} className="grid__cell press">
                  <Poster item={item} size="grid" />
                </Link>
              ))}
            </div>
          </>
        )
      ) : null}
    </Screen>
  );
}
