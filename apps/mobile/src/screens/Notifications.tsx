import { BellRing, CheckCheck } from "lucide-react";
import { api, apiWrite, EmptyState, invalidate, useQuery } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Avatar, ErrorState, Screen, timeAgo } from "../components/ui";

interface Actor {
  id: string;
  username: string | null;
  image: string | null;
}

interface Group {
  id: string;
  type: string;
  actors: Actor[];
  extraActorCount: number;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
  read: boolean;
}

const TYPE_TEXT: Record<string, string> = {
  follow: "seni takip etti",
  follow_request: "takip isteği gönderdi",
  post_like: "gönderini beğendi",
  post_reply: "gönderine yanıt verdi",
  post_repost: "gönderini paylaştı",
  post_mention: "gönderisinde senden bahsetti",
  comment_like: "yorumunu beğendi",
  comment_reply: "yorumuna yanıt verdi",
  episode_airing: "yeni bölüm yayınlandı",
  badge_earned: "rozet kazandın",
  level_up: "seviye atladın",
  quest_complete: "görevi tamamladın",
  announcement: "duyuru",
  message: "sana mesaj gönderdi",
};

function actorLine(group: Group): string {
  const names = group.actors.map((actor) => actor.username ?? "bir kullanıcı");
  if (names.length === 0) return "SerialAnime";
  const suffix = group.extraActorCount > 0 ? ` ve ${group.extraActorCount} kişi daha` : "";
  if (names.length === 1) return `${names[0]}${suffix}`;
  return `${names.slice(0, -1).join(", ")} ve ${names[names.length - 1]}${suffix}`;
}

/** Bildirimler: `/api/notifications` gruplanmış kayıtlar + tümünü okundu işaretleme. */
export function NotificationsScreen() {
  const query = useQuery("notifications", () => api.notifications(), { maxAgeMs: 15_000 });
  const groups = Array.isArray(query.data?.groups) ? (query.data.groups as Group[]) : [];

  return (
    <Screen>
      <AppBar
        title="Bildirimler"
        back
        subtitle={query.data ? `${query.data.unreadCount} okunmamış` : undefined}
        actions={
          <button
            type="button"
            className="icon-btn press"
            aria-label="Tümünü okundu işaretle"
            disabled={!query.data || query.data.unreadCount === 0}
            onClick={async () => {
              await apiWrite.markNotificationsRead().catch(() => undefined);
              invalidate("notifications");
              invalidate("bootstrap");
              query.refresh();
            }}
          >
            <CheckCheck size={18} />
          </button>
        }
      />

      {query.error && !query.data ? <ErrorState error={query.error} onRetry={query.refresh} /> : null}
      {query.loading && !query.data ? <p className="muted">Yükleniyor…</p> : null}

      {query.data && groups.length === 0 ? (
        <EmptyState icon={<BellRing size={22} />} title="Bildirim yok" description="Etkileşimler burada birikir." />
      ) : null}

      <ul className="notifications">
        {groups.map((group) => (
          <li key={group.id} className={group.read ? "notifications__item" : "notifications__item is-unread"}>
            <Avatar name={group.actors[0]?.username ?? "SA"} image={group.actors[0]?.image ?? null} size={34} />
            <div>
              <p>
                <strong>{actorLine(group)}</strong> {TYPE_TEXT[group.type] ?? group.type}
              </p>
              <small className="muted">{timeAgo(group.createdAt)}</small>
            </div>
            {!group.read ? <span className="notifications__dot" aria-label="okunmadı" /> : null}
          </li>
        ))}
      </ul>
    </Screen>
  );
}
