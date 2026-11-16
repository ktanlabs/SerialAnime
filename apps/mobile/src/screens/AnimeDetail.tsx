import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bookmark, Check, Heart, Play, Star } from "lucide-react";
import {
  api,
  apiWrite,
  formatScore,
  genreLabels,
  invalidate,
  LIBRARY_STATUS_LABEL,
  LIBRARY_STATUS_ORDER,
  runtimeLine,
  statusLabel,
  useQuery,
  type LibraryStatus,
} from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { ErrorState, Loading, Screen, Section, Sheet, Stars, Stepper } from "../components/ui";

/**
 * Anime detayı: sitenin `/anime/[slug]` sayfasının verisi (`/api/app/anime/[slug]`).
 * Kütüphane işlemleri sitenin `/api/library/[animeId]` ucuna gider; başarılı yazmadan sonra
 * hem detay hem kitaplık önbelleği tazelenir.
 */
export function AnimeDetailScreen() {
  const { slug = "" } = useParams();
  const [sheet, setSheet] = useState<"status" | "episodes" | "rate" | null>(null);
  const [saving, setSaving] = useState(false);

  const key = `anime:${slug}`;
  const { data, error, loading, refresh } = useQuery(key, () => api.anime(slug), { maxAgeMs: 20_000 });

  async function write(patch: Record<string, unknown>) {
    if (!data) return;
    setSaving(true);
    try {
      await apiWrite.setLibrary(data.anime.id, patch);
      invalidate(key);
      invalidate("library");
      invalidate("home");
      invalidate("profile");
      refresh();
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <Screen>
        <AppBar back title="Yükleniyor" />
        <Loading />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <AppBar back title="Hata" />
        <ErrorState error={error} onRetry={refresh} />
      </Screen>
    );
  }
  if (!data) return null;

  if (data.ageRestricted) {
    return (
      <Screen>
        <AppBar back title="Yaş sınırı" />
        <div className="state">
          <strong>Bu içerik 18+ olarak işaretli</strong>
          <span className="muted">
            {data.signedIn
              ? "Ayarlar > Görünürlük bölümünden 18+ içerikleri açabilirsin."
              : "Görmek için giriş yap ve yaş ayarını doğrula."}
          </span>
          <Link to="/ayarlar" className="btn btn--ghost press">
            Ayarlara git
          </Link>
        </div>
      </Screen>
    );
  }

  const { anime, entry, community, episodeNumbers, resumeAt } = data;
  const image = anime.bannerUrl ?? anime.coverUrl;
  const totalEpisodes = anime.episodes ?? episodeNumbers.length;
  const lastEpisode = episodeNumbers.length > 0 ? episodeNumbers[episodeNumbers.length - 1]! : totalEpisodes;
  const playEpisode = resumeAt?.episodeNumber ?? 1;

  return (
    <Screen className="detail">
      <AppBar back actions={<span className="muted">{anime.seasonYear ?? ""}</span>} />

      <div className="detail__hero">
        {image ? <img className="detail__banner" src={image} alt="" loading="eager" referrerPolicy="no-referrer" /> : null}
        <div className="detail__scrim" />
        <div className="detail__head">
          <div className="detail__cover">
            {anime.coverUrl ? <img src={anime.coverUrl} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : null}
          </div>
          <div className="detail__info">
            <h1>{anime.title}</h1>
            <p className="detail__sub">
              {[statusLabel(anime.status), anime.seasonYear, anime.format, runtimeLine(anime.episodes, anime.durationMin)].filter(Boolean).join(" · ")}
            </p>
            <div className="detail__scores">
              {community.ratingAverage !== null ? (
                <span>
                  <Star size={14} fill="currentColor" /> {community.ratingAverage.toFixed(1)} <small>({community.ratingCount})</small>
                </span>
              ) : null}
              {anime.averageScore !== null ? <span className="muted">AniList {formatScore(anime.averageScore)}</span> : null}
              <span className="muted">
                <Heart size={13} /> {community.likeCount}
              </span>
              <span className="muted">
                <Bookmark size={13} /> {community.saveCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="detail__actions">
        <Link to={`/izle/${anime.slug}/${playEpisode}`} className="btn btn--primary press">
          <Play size={16} fill="currentColor" /> {resumeAt ? `${playEpisode}. bölümden devam` : "İzle"}
        </Link>
        <button type="button" className="btn btn--ghost press" disabled={saving} onClick={() => setSheet("status")}>
          <Check size={16} /> {entry?.status ? LIBRARY_STATUS_LABEL[entry.status] : "Listeye ekle"}
        </button>
        <button
          type="button"
          className={entry?.liked ? "icon-btn icon-btn--active press" : "icon-btn press"}
          aria-label="Beğen"
          aria-pressed={Boolean(entry?.liked)}
          onClick={() => void write({ liked: !entry?.liked })}
        >
          <Heart size={18} fill={entry?.liked ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className={entry?.saved ? "icon-btn icon-btn--active press" : "icon-btn press"}
          aria-label="Kaydet"
          aria-pressed={Boolean(entry?.saved)}
          onClick={() => void write({ saved: !entry?.saved })}
        >
          <Bookmark size={18} fill={entry?.saved ? "currentColor" : "none"} />
        </button>
      </div>

      {entry ? (
        <div className="detail__lib">
          <button type="button" className="detail__librow press" onClick={() => setSheet("episodes")} disabled={saving}>
            <span>İzlenen bölüm</span>
            <strong className="tabular">{entry.episodesWatched} / {totalEpisodes || "?"}</strong>
          </button>
          <button type="button" className="detail__librow press" onClick={() => setSheet("rate")} disabled={saving}>
            <span>Puanım</span>
            <strong>{entry.rating !== null ? `${entry.rating.toFixed(1)} ★` : "Puanla"}</strong>
          </button>
        </div>
      ) : null}

      {anime.genres.length > 0 ? (
        <div className="chips chips--wrap">
          {anime.genres.map((genre, index) => (
            <Chip key={genre}>{genreLabels([genre])[0] ?? genre}</Chip>
          ))}
        </div>
      ) : null}

      {anime.synopsis ? (
        <Section title="Konu">
          <p className="detail__synopsis">{anime.synopsis}</p>
        </Section>
      ) : null}

      {episodeNumbers.length > 0 || totalEpisodes ? (
        <Section title={`Bölümler${totalEpisodes ? ` · ${totalEpisodes}` : ""}`}>
          <div className="episodes">
            {(episodeNumbers.length > 0 ? episodeNumbers : Array.from({ length: Math.min(totalEpisodes, 200) }, (_, index) => index + 1)).map((number) => {
              const watched = entry ? number <= entry.episodesWatched : false;
              return (
                <Link key={number} to={`/izle/${anime.slug}/${number}`} className={watched ? "episode is-watched press" : "episode press"}>
                  {number}
                </Link>
              );
            })}
          </div>
          {episodeNumbers.length === 0 ? <p className="muted">Bölüm listesi katalogda yok; numaralar toplam bölüm sayısından üretildi.</p> : null}
        </Section>
      ) : (
        <p className="muted">Bu kayıt için bölüm bilgisi yok.</p>
      )}

      <Sheet open={sheet === "status"} title="Kütüphane durumu" onClose={() => setSheet(null)}>
        <div className="status-list">
          {LIBRARY_STATUS_ORDER.map((status: LibraryStatus) => (
            <button
              key={status}
              type="button"
              className={entry?.status === status ? "status-list__item is-active press" : "status-list__item press"}
              onClick={() => {
                void write({ status });
                setSheet(null);
              }}
            >
              {LIBRARY_STATUS_LABEL[status]}
            </button>
          ))}
          {entry?.status ? (
            <button
              type="button"
              className="status-list__item status-list__item--danger press"
              onClick={() => {
                void write({ status: null });
                setSheet(null);
              }}
            >
              Listeden çıkar
            </button>
          ) : null}
        </div>
      </Sheet>

      <Sheet open={sheet === "episodes"} title="İzlenen bölüm" onClose={() => setSheet(null)}>
        <p className="muted">Kaç bölüm izlediğini seç; site ilerlemen buna göre güncellenir.</p>
        <Stepper
          value={entry?.episodesWatched ?? 0}
          max={lastEpisode}
          label={String(lastEpisode)}
          onChange={(next) => void write({ episodesWatched: next })}
        />
      </Sheet>

      <Sheet open={sheet === "rate"} title="Puanla" onClose={() => setSheet(null)}>
        <Stars value={entry?.rating ?? null} onChange={(next) => void write({ rating: next })} />
        <p className="muted">Puanın sitenin ortalama puanına eklenir.</p>
      </Sheet>
    </Screen>
  );
}
