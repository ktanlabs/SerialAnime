import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { summarizeActors } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";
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
      <div className="flex flex-col gap-4 py-5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Bildirimler</h1>
        <p className="text-sm text-muted">
          Bildirimlerini görmek için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
      </div>
    );
  }

  const groups = await listNotifications(user.id);
  await markAllNotificationsRead(user.id); // sayfayı açmak, tümünü okundu sayar

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Bildirimler</h1>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-line bg-surface p-10 text-center">
          <Bell className="size-8 text-muted" aria-hidden="true" />
          <p className="font-medium">Henüz bildirimin yok</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                href={hrefFor(group)}
                className="flex items-start gap-1 rounded-xl px-3 py-3 hover:bg-surface-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{summarizeActors(group)}</span> {notificationText(group.type)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    <LocalTime iso={group.createdAt} mode="datetime" />
                  </p>
                </div>
                {!group.read ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
