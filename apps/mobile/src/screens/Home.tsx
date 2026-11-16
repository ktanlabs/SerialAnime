import { Link } from "react-router-dom";
import { Bell, CalendarDays, Compass, Flame, Play, Sparkles, TrendingUp } from "lucide-react";
import { api, useApiBase, useQuery, useSession, type PostDto } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Rail } from "../components/Rail";
import { Spotlight } from "../components/Spotlight";
import { PostCard } from "../components/PostCard";
import { Poster, PosterSkeleton } from "@serialanime/app-core";
import { ErrorState, Screen, Section } from "../components/ui";

/**
 * Ana sayfa: sitenin `/` sayfasının verisi (`/api/app/home`).
 * Vitrin, kaldığın yer, sezon, trend, yeni eklenenler ve topluluk akışı.
 */
export function HomeScreen() {
  const base = useApiBase();
  const { user, unreadCount } = useSession();
  const { data, error, loading, refresh } = useQuery("home", () => api.home(), { maxAgeMs: 30_000 });

  return (
    <Screen>
      <AppBar
        title="SerialAnime"
        subtitle={user?.username ? `@${user.username}` : undefined}
        actions={
          <>
            <Link to="/bildirimler" className="icon-btn press" aria-label="Bildirimler">
              <Bell size={19} />
              {unreadCount > 0 ? <span className="icon-btn__dot">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
            </Link>
            <Link to="/ara" className="icon-btn press" aria-label="Ara">
              <Compass size={19} />
            </Link>
          </>
        }
      />

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}

      {data?.announcement ? (
        <div className="announce" role="status">
          <Sparkles size={15} />
          <span>{String(data.announcement.title ?? data.announcement.body ?? "Duyuru")}</span>
        </div>
      ) : null}

      {data && data.spotlight.length > 0 ? <Spotlight items={data.spotlight} /> : null}
      {!data && loading ? <div className="hero hero--loading"><span className="spinner" /></div> : null}

      <div className="quick">
        <Link to="/kesfet" className="quick__item press">
          <Compass size={18} />
          <span>Keşfet</span>
        </Link>
        <Link to="/takvim" className="quick__item press">
          <CalendarDays size={18} />
          <span>Takvim</span>
        </Link>
        <Link to="/kitaplik" className="quick__item press">
          <Flame size={18} />
          <span>Kitaplık</span>
        </Link>
        <Link to="/topluluk" className="quick__item press">
          <TrendingUp size={18} />
          <span>Topluluk</span>
        </Link>
      </div>

      {data && data.continueWatching.length > 0 ? (
        <Rail title="Kaldığın yer" actionLabel="Kitaplık" actionTo="/kitaplik">
          {data.continueWatching.map((item) => (
            <Link key={item.id} to={`/izle/${item.slug}/${item.episodeNumber}`} className="rail__item rail__item--wide press">
              <Poster
                size="wide"
                item={{ id: item.id, title: item.title, coverUrl: item.coverUrl, coverColor: item.coverColor }}
                progress={item.percent}
              />
              <span className="rail__caption">
                <Play size={12} fill="currentColor" /> {item.episodeNumber}. bölüm · %{Math.round(item.percent)}
              </span>
            </Link>
          ))}
        </Rail>
      ) : null}

      {data && data.seasonItems.length > 0 ? (
        <Rail title={`${data.season.year} ${data.season.season === "WINTER" ? "Kış" : data.season.season === "SPRING" ? "İlkbahar" : data.season.season === "SUMMER" ? "Yaz" : "Sonbahar"} sezonu`} actionLabel="Tümü" actionTo="/kesfet">
          {data.seasonItems.map((item) => (
            <Link key={item.id} to={`/anime/${item.slug}`} className="rail__item press">
              <Poster item={item} size="rail" />
            </Link>
          ))}
        </Rail>
      ) : null}

      <Rail title="Trend" actionLabel="Tümü" actionTo="/kesfet">
        {data
          ? data.trending.map((item) => (
              <Link key={item.id} to={`/anime/${item.slug}`} className="rail__item press">
                <Poster item={item} size="rail" />
              </Link>
            ))
          : Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="rail__item">
                <PosterSkeleton size="rail" />
              </div>
            ))}
      </Rail>

      <Rail title="Yeni eklenenler" actionLabel="Tümü" actionTo="/kesfet">
        {data
          ? data.newest.map((item) => (
              <Link key={item.id} to={`/anime/${item.slug}`} className="rail__item press">
                <Poster item={item} size="rail" />
              </Link>
            ))
          : Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="rail__item">
                <PosterSkeleton size="rail" />
              </div>
            ))}
      </Rail>

      {data && data.posts.length > 0 ? (
        <Section
          title="Topluluk"
          action={
            <Link to="/topluluk" className="rail__action">
              Akışa git
            </Link>
          }
        >
          <div className="posts">
            {data.posts.slice(0, 3).map((post: PostDto) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </Section>
      ) : null}

      <p className="footnote">
        Veriler sitenin sunucusundan gelir: <a href={base} target="_blank" rel="noreferrer">{base.replace(/^https?:\/\//, "")}</a>
      </p>
    </Screen>
  );
}
