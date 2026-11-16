import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, apiWrite, formatScore, genreLabels, invalidate, LIBRARY_STATUS_LABEL, LIBRARY_STATUS_ORDER, runtimeLine, statusLabel, useQuery, type LibraryStatus } from "@serialanime/app-core";

/**
 * Anime detayı: sitenin `/anime/[slug]` verisi (`/api/app/anime/[slug]`).
 * Kütüphane işlemleri sitenin `/api/library/[animeId]` ucuna gider.
 */
export function Detail() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [statusOpen, setStatusOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, error, loading, refresh } = useQuery(`anime:${slug}`, () => api.anime(slug), { maxAgeMs: 20_000 });

  async function write(patch: Record<string, unknown>) {
    if (!data || data.ageRestricted) return;
    setSaving(true);
    try {
      await apiWrite.setLibrary(data.anime.id, patch);
      invalidate(`anime:${slug}`);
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
      <div className="tv-screen">
        <p className="tv-end">Yükleniyor…</p>
      </div>
    );
  }
  if (error && !data) {
    return (
      <div className="tv-screen">
        <div className="tv-empty">
          <p className="tv-rail__sub">Detay yüklenemedi.</p>
          <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={refresh}>
            Tekrar dene
          </button>
        </div>
      </div>
    );
  }
  if (!data) return null;

  if (data.ageRestricted) {
    return (
      <div className="tv-screen">
        <div className="tv-empty">
          <h1 className="tv-page-title">Yaş sınırı</h1>
          <p className="tv-rail__sub">
            {data.signedIn ? "18+ içerikler Ayarlar > Görünürlük bölümünden açılabilir." : "Görmek için giriş yap."}
          </p>
          <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={() => navigate("/ayarlar")}>
            Ayarlara git
          </button>
        </div>
      </div>
    );
  }

  const { anime, entry, community, episodeNumbers } = data;
  const image = anime.bannerUrl ?? anime.coverUrl;
  const totalEpisodes = anime.episodes ?? episodeNumbers.length;
  const playEpisode = data.resumeAt?.episodeNumber ?? 1;

  return (
    <div className="tv-screen">
      <div className="tv-detail-hero">
        <div
          className="tv-detail-hero__art"
          style={image ? { backgroundImage: `url(${image})`, backgroundSize: "cover", backgroundPosition: "center 20%" } : undefined}
          aria-hidden="true"
        />
        <div className="tv-detail-hero__veil" aria-hidden="true" />
        <div className="tv-detail-hero__body">
          <div className="tv-detail-hero__chips">
            <span>{statusLabel(anime.status)}</span>
            {anime.seasonYear ? <span>{anime.seasonYear}</span> : null}
            {anime.format ? <span>{anime.format}</span> : null}
            {community.ratingAverage !== null ? (
              <span className="tv-detail-hero__score">★ {community.ratingAverage.toFixed(1)}</span>
            ) : null}
            {anime.averageScore !== null ? <span>AniList {formatScore(anime.averageScore)}</span> : null}
          </div>
          <h1 className="tv-detail-hero__title">{anime.title}</h1>
          <p className="tv-detail-hero__meta">
            {runtimeLine(anime.episodes, anime.durationMin)} · {community.likeCount} beğeni · {community.saveCount} kaydetme
          </p>
          <div className="tv-detail-hero__tags">
            {genreLabels(anime.genres).map((genre) => (
              <span key={genre} className="tv-tag">
                {genre}
              </span>
            ))}
          </div>
          <div className="tv-detail-hero__actions">
            <button type="button" data-focusable className="tv-btn tv-btn--primary" onClick={() => navigate(`/izle/${anime.slug}/${playEpisode}`)}>
              ▶ {playEpisode}. bölüm
            </button>
            <button
              type="button"
              data-focusable
              className="tv-btn tv-btn--ghost"
              disabled={saving}
              onClick={() => setStatusOpen((value) => !value)}
            >
              {entry?.status ? LIBRARY_STATUS_LABEL[entry.status] : "Listeye ekle"}
            </button>
            <button
              type="button"
              data-focusable
              className="tv-btn tv-btn--ghost"
              disabled={saving}
              onClick={() => void write({ liked: !entry?.liked })}
            >
              {entry?.liked ? "♥ Beğenildi" : "♡ Beğen"}
            </button>
            <button
              type="button"
              data-focusable
              className="tv-btn tv-btn--ghost"
              disabled={saving}
              onClick={() => void write({ saved: !entry?.saved })}
            >
              {entry?.saved ? "🔖 Kaydedildi" : "🔖 Kaydet"}
            </button>
          </div>
          {statusOpen ? (
            <div className="tv-detail-hero__chips" style={{ flexWrap: "wrap", marginTop: "0.5rem" }}>
              {LIBRARY_STATUS_ORDER.map((status: LibraryStatus) => (
                <button
                  key={status}
                  type="button"
                  data-focusable
                  className={entry?.status === status ? "tv-chip is-active" : "tv-chip"}
                  onClick={() => {
                    void write({ status });
                    setStatusOpen(false);
                  }}
                >
                  {LIBRARY_STATUS_LABEL[status]}
                </button>
              ))}
              {entry?.status ? (
                <button
                  type="button"
                  data-focusable
                  className="tv-chip"
                  onClick={() => {
                    void write({ status: null });
                    setStatusOpen(false);
                  }}
                >
                  Listeden çıkar
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {anime.synopsis ? (
        <section className="tv-rail">
          <header className="tv-rail__head">
            <h2 className="tv-rail__title">Konu</h2>
          </header>
          <p className="tv-rail__sub" style={{ maxWidth: "62rem", fontSize: "0.9rem", lineHeight: 1.6 }}>
            {anime.synopsis}
          </p>
        </section>
      ) : null}

      {entry ? (
        <section className="tv-rail">
          <header className="tv-rail__head">
            <h2 className="tv-rail__title">İlerleme</h2>
          </header>
          <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
            <div className="tv-setting" style={{ minWidth: "14rem" }}>
              <div className="tv-setting__title">İzlenen bölüm</div>
              <div className="tv-setting__text">
                {entry.episodesWatched} / {totalEpisodes || "?"}
              </div>
            </div>
            <button
              type="button"
              data-focusable
              className="tv-btn tv-btn--ghost"
              onClick={() => void write({ episodesWatched: Math.min(totalEpisodes || entry.episodesWatched + 1, entry.episodesWatched + 1) })}
            >
              +1 bölüm
            </button>
            <div className="tv-setting" style={{ minWidth: "14rem" }}>
              <div className="tv-setting__title">Puanım</div>
              <div className="tv-setting__text">{entry.rating !== null ? `${entry.rating.toFixed(1)} ★` : "Puanla"}</div>
            </div>
          </div>
        </section>
      ) : null}

      {episodeNumbers.length > 0 || totalEpisodes ? (
        <section className="tv-episodes">
          <header className="tv-page-head" style={{ padding: "0 0.2rem 0.8rem" }}>
            <h2 className="tv-page-title" style={{ fontSize: "1.2rem" }}>
              Bölümler {totalEpisodes ? `· ${totalEpisodes}` : ""}
            </h2>
          </header>
          <div className="tv-episode-grid">
            {(episodeNumbers.length > 0 ? episodeNumbers : Array.from({ length: Math.min(totalEpisodes, 200) }, (_, index) => index + 1)).map((number) => {
              const watched = entry ? number <= entry.episodesWatched : false;
              return (
                <button
                  key={number}
                  type="button"
                  data-focusable
                  className={["tv-episode", watched ? "is-watched" : "", number === playEpisode ? "is-next" : ""].filter(Boolean).join(" ")}
                  onClick={() => navigate(`/izle/${anime.slug}/${number}`)}
                >
                  <span className="tabular">{number}.</span>
                  <span>{watched ? "İzlendi" : "İzle"}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
