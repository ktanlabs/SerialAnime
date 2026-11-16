import { useState } from "react";
import { Link } from "react-router-dom";
import { ListOrdered, Play } from "lucide-react";
import { api, LIBRARY_FILTERS, LIBRARY_STATUS_LABEL, Poster, PosterSkeleton, useQuery } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { EmptyState } from "@serialanime/app-core";
import { ErrorState, Screen, Section } from "../components/ui";
import { Rail } from "../components/Rail";

/**
 * Kitaplık: sitenin `/listelerim` sayfasının verisi (`/api/app/library`).
 * Durum süzgeçleri, 18+ kararı ve "kaldığın yer" rafı sunucudan gelir.
 */
export function LibraryScreen() {
  const [filter, setFilter] = useState("all");
  const { data, error, loading, refresh } = useQuery(`library:${filter}`, () => api.library(filter), { maxAgeMs: 20_000 });

  return (
    <Screen>
      <AppBar title="Kitaplık" subtitle={data ? `${data.items.length} kayıt` : undefined} />

      <div className="chips chips--scroll">
        {LIBRARY_FILTERS.map((option) => (
          <Chip key={option.value} active={filter === option.value} onClick={() => setFilter(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}

      {data && data.continueWatching.length > 0 && filter !== "liked" && filter !== "saved" ? (
        <Rail title="İzlemeye devam et">
          {data.continueWatching.map((item) => (
            <Link key={item.id} to={`/izle/${item.slug}/${item.episodeNumber}`} className="rail__item rail__item--wide press">
              <Poster size="wide" item={{ id: item.id, title: item.title, coverUrl: item.coverUrl, coverColor: item.coverColor }} progress={item.percent} />
              <span className="rail__caption">
                <Play size={12} fill="currentColor" /> {item.episodeNumber}. bölüm
              </span>
            </Link>
          ))}
        </Rail>
      ) : null}

      {loading && !data ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, index) => (
            <PosterSkeleton key={index} size="grid" />
          ))}
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <EmptyState
          title="Burada henüz bir şey yok"
          description="Sitede bir animeyi listene eklediğinde burada görünür."
          action={
            <Link to="/kesfet" className="btn btn--ghost press">
              Keşfet
            </Link>
          }
        />
      ) : null}

      <div className="grid">
        {(data?.items ?? []).map((item) => (
          <Link key={item.id} to={`/anime/${item.slug}`} className="grid__cell press">
            <Poster item={item} size="grid" />
            <span className="grid__badge">
              {item.status ? LIBRARY_STATUS_LABEL[item.status] : `${item.episodesWatched} bölüm`}
              {item.rating !== null ? ` · ${item.rating.toFixed(1)}★` : ""}
            </span>
          </Link>
        ))}
      </div>

      {data && data.lists.length > 0 ? (
        <Section title="Listelerim">
          <ul className="rows">
            {data.lists.map((list) => (
              <li key={list.id} className="rows__item">
                <ListOrdered size={17} />
                <span>
                  <strong>{list.name}</strong>
                  <small className="muted">{list.itemCount} kayıt · {list.visibility === "private" ? "özel" : list.visibility === "unlisted" ? "bağlantıyla" : "herkese açık"}</small>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </Screen>
  );
}
