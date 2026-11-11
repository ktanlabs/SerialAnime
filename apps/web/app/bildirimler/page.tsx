import type { Metadata } from "next";
import Link from "next/link";
import { AtSign, Bell, BellOff, Heart, MessageCircle, Repeat2, UserCheck, UserPlus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { summarizeActors } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";
import { Badge, ButtonLink, EmptyState, PageHeader, SectionHeader } from "@/components/ui/kit";
import { listNotifications, markAllNotificationsRead } from "@/lib/community/notifications";
import { notificationText } from "@/lib/community/notification-text";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Bildirimler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Group = Awaited<ReturnType<typeof listNotifications>>[number];

const TYPES: Record<string, { icon: LucideIcon; tone: "accent" | "success" | "danger" }> = {
  like: { icon: Heart, tone: "danger" },
  reply: { icon: MessageCircle, tone: "accent" },
  mention: { icon: AtSign, tone: "accent" },
  repost: { icon: Repeat2, tone: "success" },
  follow: { icon: UserPlus, tone: "accent" },
  follow_accept: { icon: UserCheck, tone: "success" },
  follow_request: { icon: UserPlus, tone: "accent" },
};

const TONE_STYLES = {
  accent: "bg-accent-soft text-accent",
  success: "bg-success/15 text-success",
  danger: "bg-danger/12 text-danger",
} as const;

function hrefFor(group: Group): string {
  if (group.targetType === "post" && group.targetId) return `/topluluk/gonderi/${group.targetId}`;
  if ((group.type === "follow" || group.type === "follow_accept") && group.actors[0]?.username) {
    return `/u/${group.actors[0].username}`;
  }
  if (group.type === "follow_request") return "/ayarlar";
  return "#";
}

/** Bugün / dün / tarih başlıkları: liste günlere bölünür. */
function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Bugün";
  if (date.toDateString() === yesterday.toDateString()) return "Dün";
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function groupByDay(groups: Group[]): Array<{ label: string; items: Group[] }> {
  const buckets = new Map<string, Group[]>();
  for (const group of groups) {
    const label = dayLabel(group.createdAt);
    const bucket = buckets.get(label);
    if (bucket) bucket.push(group);
    else buckets.set(label, [group]);
  }
  return Array.from(buckets, ([label, items]) => ({ label, items }));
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
  const unread = groups.filter((group) => !group.read).length;
  const days = groupByDay(groups);

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Bildirimler"
        description="Beğeniler, yanıtlar, alıntılar ve takipler — güne göre."
        actions={
          <ButtonLink href="/ayarlar#bildirimler" variant="secondary" size="sm">
            Tercihler
          </ButtonLink>
        }
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Henüz bildirimin yok"
          description="Biri seni takip ettiğinde, gönderini beğendiğinde ya da yanıtladığında burada görünecek."
          action={
            <ButtonLink href="/topluluk" variant="secondary" size="sm">
              Topluluğa git
            </ButtonLink>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {unread > 0 ? (
            <p className="text-xs font-semibold text-muted">
              <Badge tone="accent">{unread} yeni</Badge> <span className="ml-1">bu sayfayı açınca okundu sayıldı.</span>
            </p>
          ) : null}

          {days.map((day) => (
            <section key={day.label} aria-label={day.label} className="flex flex-col gap-2">
              <SectionHeader title={day.label} />
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
                {day.items.map((group) => {
                  const meta = TYPES[group.type] ?? { icon: Bell, tone: "accent" as const };
                  const Icon = meta.icon;
                  return (
                    <li key={group.id}>
                      <Link
                        href={hrefFor(group)}
                        className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/70"
                      >
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-full ${TONE_STYLES[meta.tone]}`}
                          aria-hidden="true"
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug">
                            <span className="font-semibold">{summarizeActors(group)}</span> {notificationText(group.type)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            <LocalTime iso={group.createdAt} mode="datetime" />
                          </p>
                        </div>
                        {!group.read ? <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
