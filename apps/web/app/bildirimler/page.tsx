import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import { summarizeActors } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { listNotifications, markAllNotificationsRead } from "@/lib/community/notifications";
import { notificationText } from "@/lib/community/notification-text";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Bildirimler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function hrefFor(group: Awaited<ReturnType<typeof listNotifications>>[number]): string {
  if (group.targetType === "post" && group.targetId) return `/topluluk/gonderi/${group.targetId}`;
  if ((group.type === "follow" || group.type === "follow_accept") && group.actors[0]?.username) {
    return `/u/${group.actors[0].username}`;
  }
  if (group.type === "follow_request") return "/ayarlar";
  return "#";
}

export default async function NotificationsPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-5 py-5">
        <PageHeader eyebrow="Hesap" title="Bildirimler" />
        <EmptyState
          icon={BellOff}
          title="Bildirimlerini görmek için giriş yap"
          description="Beğeniler, yanıtlar ve takip istekleri burada toplanır."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      </div>
    );
  }

  const groups = await listNotifications(user.id);
  await markAllNotificationsRead(user.id); // sayfayı açmak, tümünü okundu sayar

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Bildirimler"
        description="Hangi bildirimleri görmek istediğini Ayarlar'dan seçebilirsin."
        actions={
          <ButtonLink href="/ayarlar" variant="secondary" size="sm">
            Tercihler
          </ButtonLink>
        }
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Henüz bildirimin yok"
          description="Biri seni takip ettiğinde, gönderini beğendiğinde ya da yanıtladığında burada görünecek."
          action={<ButtonLink href="/topluluk" variant="secondary" size="sm">Topluluğa git</ButtonLink>}
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          {groups.map((group) => (
            <li key={group.id}>
              <Link href={hrefFor(group)} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <Bell className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{summarizeActors(group)}</span> {notificationText(group.type)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    <LocalTime iso={group.createdAt} mode="datetime" />
                  </p>
                </div>
                {!group.read ? <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
