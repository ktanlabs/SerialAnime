import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownWideNarrow, SlidersHorizontal } from "lucide-react";
import { api, FORMAT_OPTIONS, GENRES, Poster, PosterSkeleton, SORT_OPTIONS, useQuery } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { EmptyState } from "@serialanime/app-core";
import { ErrorState, Screen, Sheet } from "../components/ui";

/**
 * Katalog: sitenin `/anime` sayfasının süzgeçleri (tür, biçim, sıralama) ve sayfalama.
 * Sorgu parametreleri sitenin okuduğu anahtarlarla gönderilir: tur/bicim/sirala/sayfa.
 */
export function BrowseScreen() {
  const [genre, setGenre] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [sort, setSort] = useState("popularity");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const key = `catalog:${genre ?? "-"}:${format ?? "-"}:${sort}:${page}`;
  const { data, error, loading, refresh } = useQuery(
    key,
    () => api.catalog({ tur: genre, bicim: format, sirala: sort, sayfa: page }),
    { maxAgeMs: 60_000 },
  );

  function reset(next: () => void) {
    next();
    setPage(1);
  }

  return (
    <Screen>
      <AppBar
        title="Keşfet"
        subtitle={data ? `${data.items.length} kayıt · sayfa ${data.page}` : undefined}
        actions={
          <button type="button" className="icon-btn press" aria-label="Süzgeçler" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal size={19} />
          </button>
        }
      />

      <div className="chips chips--scroll">
        <Chip active={genre === null} onClick={() => reset(() => setGenre(null))}>
          Tümü
        </Chip>
        {GENRES.map((option) => (
          <Chip key={option.value} active={genre === option.value} onClick={() => reset(() => setGenre(option.value))}>
            {option.label}
          </Chip>
        ))}
      </div>

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}

      {data && data.items.length === 0 ? (
        <EmptyState title="Sonuç yok" description="Bu süzgeçlerle kayıt bulunamadı. Süzgeçleri gevşetmeyi dene." />
      ) : null}

      <div className="grid">
        {data
          ? data.items.map((item) => (
              <Link key={item.id} to={`/anime/${item.slug}`} className="grid__cell press">
                <Poster item={item} size="grid" />
              </Link>
            ))
          : Array.from({ length: 9 }, (_, index) => <PosterSkeleton key={index} size="grid" />)}
      </div>

      {data?.hasMore ? (
        <button type="button" className="btn btn--ghost btn--block press" disabled={loading} onClick={() => setPage((value) => value + 1)}>
          <ArrowDownWideNarrow size={16} /> Daha fazla yükle
        </button>
      ) : null}

      <Sheet open={filtersOpen} title="Süzgeçler" onClose={() => setFiltersOpen(false)}>
        <div className="filter-group">
          <span className="eyebrow">Biçim</span>
          <div className="chips chips--wrap">
            <Chip active={format === null} onClick={() => reset(() => setFormat(null))}>
              Hepsi
            </Chip>
            {FORMAT_OPTIONS.map((option) => (
              <Chip key={option.value} active={format === option.value} onClick={() => reset(() => setFormat(option.value))}>
                {option.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="eyebrow">Sıralama</span>
          <div className="chips chips--wrap">
            {SORT_OPTIONS.map((option) => (
              <Chip key={option.value} active={sort === option.value} onClick={() => reset(() => setSort(option.value))}>
                {option.label}
              </Chip>
            ))}
          </div>
        </div>
        <button type="button" className="btn btn--primary btn--block press" onClick={() => setFiltersOpen(false)}>
          Sonuçları gör
        </button>
      </Sheet>
    </Screen>
  );
}
