import { Link } from "react-router-dom";
import { Award, Bell, Bookmark, ListOrdered, LogOut, Settings, Target } from "lucide-react";
import { api, logout, useQuery, useSession } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Avatar, ErrorState, Screen, Section } from "../components/ui";
import { ProgressBar } from "@serialanime/app-core";

/**
 * Profil: sitenin `/profil` sayfasının özeti — seviye/XP, kütüphane sayaçları,
 * rozetler, görevler ve listeler. Tümü `/api/app/profile` çağrısından gelir.
 */
export function ProfileScreen() {
  const { user, unreadCount } = useSession();
  const { data, error, refresh } = useQuery("profile", () => api.profile(), { maxAgeMs: 20_000 });

  return (
    <Screen>
      <AppBar
        title="Profil"
        actions={
          <>
            <Link to="/bildirimler" className="icon-btn press" aria-label="Bildirimler">
              <Bell size={19} />
              {unreadCount > 0 ? <span className="icon-btn__dot">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
            </Link>
            <Link to="/ayarlar" className="icon-btn press" aria-label="Ayarlar">
              <Settings size={19} />
            </Link>
          </>
        }
      />

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}

      <div className="profile__head">
        <Avatar name={data?.user.name ?? user?.name ?? "?"} image={data?.user.image ?? user?.image} size={68} />
        <div>
          <h2>{data?.user.name ?? user?.name ?? "Kullanıcı"}</h2>
          <p className="muted">
            {data?.user.username ? `@${data.user.username}` : ""}
            {data?.user.role ? ` · ${data.user.role}` : ""}
            {data?.user.isPrivate ? " · gizli hesap" : ""}
          </p>
        </div>
      </div>

      {data ? (
        <>
          <div className="level">
            <div className="level__head">
              <strong>Seviye {data.xp.level}</strong>
              <span className="muted tabular">{data.xp.totalXp} XP</span>
            </div>
            <ProgressBar value={data.xp.progressPercent} label="Seviye ilerlemesi" />
            <div className="level__foot muted">
              <span>{data.xp.currentLevelXp} / {data.xp.nextLevelXp} XP</span>
              <span>{data.xp.credits} kredi</span>
            </div>
          </div>

          <div className="stats">
            <Stat label="Başlık" value={data.stats.titles} />
            <Stat label="Bölüm" value={data.stats.episodes} />
            <Stat label="Bitirdim" value={data.stats.completed} />
            <Stat label="İzliyorum" value={data.stats.watching} />
            <Stat label="Beğeni" value={data.stats.liked} />
            <Stat label="Ortalama" value={data.stats.averageRating !== null ? `${data.stats.averageRating}` : "—"} />
          </div>

          <Section title={`Rozetler · ${data.badges.filter((badge) => badge.earned).length}/${data.badges.length}`}>
            <div className="badges">
              {data.badges.map((badge) => (
                <span key={badge.id} className={badge.earned ? "badge is-earned" : "badge"} title={badge.description}>
                  <Award size={15} />
                  {badge.name}
                </span>
              ))}
            </div>
          </Section>

          <Section title="Görevler">
            {data.quests.length === 0 ? <p className="muted">Bu dönem için görev yok.</p> : null}
            <ul className="rows">
              {data.quests.map((quest) => (
                <li key={quest.id} className="rows__item rows__item--stack">
                  <span className="rows__row">
                    <Target size={16} />
                    <strong>{quest.title}</strong>
                    <small className={quest.completed ? "pill is-done" : "pill"}>
                      {quest.progress}/{quest.target}
                    </small>
                  </span>
                  <ProgressBar value={(quest.progress / Math.max(1, quest.target)) * 100} />
                </li>
              ))}
            </ul>
          </Section>

          {data.lists.length > 0 ? (
            <Section title="Listeler">
              <ul className="rows">
                {data.lists.map((list) => (
                  <li key={list.id} className="rows__item">
                    <ListOrdered size={16} />
                    <span>
                      <strong>{list.name}</strong>
                      <small className="muted">{list.itemCount} kayıt</small>
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </>
      ) : null}

      <div className="profile__links">
        <Link to="/kitaplik" className="rows__item press">
          <Bookmark size={17} /> Kitaplığım
        </Link>
        <Link to="/ayarlar" className="rows__item press">
          <Settings size={17} /> Ayarlar
        </Link>
        <button type="button" className="rows__item rows__item--danger press" onClick={() => void logout()}>
          <LogOut size={17} /> Çıkış yap
        </button>
      </div>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stats__cell">
      <strong className="tabular">{value}</strong>
      <span className="eyebrow">{label}</span>
    </div>
  );
}
