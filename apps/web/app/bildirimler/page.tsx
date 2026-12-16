import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  AtSign,
  Bell,
  BellOff,
  BellRing,
  Flame,
  Heart,
  ListMusic,
  MessageCircle,
  MessageSquare,
  Repeat2,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { summarizeActors, type NotificationItem, type NotificationTarget } from "@serialanime/shared";
import { LocalTime } from "@/components/calendar/LocalTime";
import {
  ButtonLink,
  Callout,
  EmptyState,
  Page,
  PageHeader,
  Panel,
  SectionHeader,
} from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { MarkAllReadButton } from "@/components/community/MarkAllReadButton";
import { FollowRequestRow } from "@/components/community/FollowRequestRow";
import { NotificationLink } from "@/components/community/NotificationLink";
import { listNotificationItems } from "@/lib/community/notifications";
import { listPendingFollowRequests } from "@/lib/community/social";
import { notificationText } from "@/lib/community/notification-text";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Bildirimler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ tur?: string }>;
}

type Group = NotificationItem;

const TYPES: Record<string, { icon: LucideIcon; tone: "accent" | "success" | "danger" }> = {
  like: { icon: Heart, tone: "danger" },
  reply: { icon: MessageCircle, tone: "accent" },
  mention: { icon: AtSign, tone: "accent" },
  repost: { icon: Repeat2, tone: "success" },
  follow: { icon: UserPlus, tone: "accent" },
  follow_accept: { icon: UserCheck, tone: "success" },
  follow_request: { icon: UserPlus, tone: "accent" },
  streak: { icon: Flame, tone: "danger" },
  system: { icon: BellRing, tone: "accent" },
  message: { icon: MessageSquare, tone: "accent" },
  comment: { icon: MessageCircle, tone: "accent" },
  comment_like: { icon: Heart, tone: "danger" },
  list: { icon: ListMusic, tone: "success" },
  moderation: { icon: ShieldAlert, tone: "danger" },
  security: { icon: ShieldCheck, tone: "accent" },
};

const TONE_STYLES = {
  accent: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  danger: "bg-destructive/12 text-destructive",
} as const;

interface NotificationFilter {
  id: string;
  label: string;
  icon: LucideIcon;
  types: readonly string[] | null;
  /** Yalnızca okunmamışları gösteren sekme. */
  unreadOnly?: boolean;
}

const FILTERS: readonly NotificationFilter[] = [
  { id: "all", label: "Tümü", icon: Bell, types: null },
  { id: "okunmamis", label: "Okunmamış", icon: BellRing, types: null, unreadOnly: true },
  { id: "etkilesim", label: "Etkileşim", icon: Heart, types: ["like", "reply", "repost", "comment", "comment_like"] },
  { id: "mesaj", label: "Mesaj", icon: MessageSquare, types: ["message"] },
  { id: "bahsetme", label: "Bahsetme", icon: AtSign, types: ["mention"] },
  { id: "takip", label: "Takip", icon: Users, types: ["follow", "follow_accept", "follow_request"] },
  { id: "listeler", label: "Listeler", icon: ListMusic, types: ["list"] },
  { id: "moderasyon", label: "Moderasyon", icon: ShieldAlert, types: ["moderation", "security"] },
  { id: "seri", label: "Seri", icon: Flame, types: ["streak"] },
  { id: "sistem", label: "Sistem", icon: BellRing, types: ["system"] },
];

function hrefFor(group: Group): string {
  if (group.targetType === "post" && group.targetId) return `/topluluk/gonderi/${group.targetId}`;
  if (group.type === "message" && group.targetId) return `/mesajlar/${group.targetId}`;
  if (group.type === "list" && group.targetId) return `/liste/${group.targetId}`;
  if (group.type === "moderation" || group.type === "security") return "/ayarlar?bolum=hesap";
  if ((group.type === "follow" || group.type === "follow_accept") && group.actors[0]?.username) {
    return `/u/${group.actors[0].username}`;
  }
  if (group.type === "follow_request") return "/bildirimler?tur=takip";
  if (group.type === "streak") return "/anime";
  return "#";
}

/**
 * Bildirimin konusu olan gönderi: gövdesi, yazarı ve yanıt sayısı.
 * Satır tek başına "ne oldu"yu söylüyor; bu blok "hangi gönderi" sorusunu yanıtlar.
 */
function TargetPreview({ target, isReply }: { target: NotificationTarget; isReply: boolean }) {
  return (
    <span className="mt-1.5 block rounded-control bg-muted/50 px-2.5 py-2">
      {target.body ? (
        <span className="line-clamp-2 block text-xs leading-relaxed text-foreground/80">
          {target.body}
        </span>
      ) : null}
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.7rem] text-muted-foreground">
        {target.authorUsername ? <span>@{target.authorUsername}</span> : null}
        {target.replyCount > 0 ? (
          <span className="tabular-nums">{target.replyCount} yanıt</span>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-0.5 font-semibold text-primary">
          {isReply ? "Yanıtı aç" : "Gönderiyi aç"}
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </span>
      </span>
    </span>
  );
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

export default async function NotificationsPage({ searchParams }: PageProps) {
  const { tur } = await searchParams;
  const user = await getSessionUser();

  if (!user) {
    return (
      <Page className="gap-5 sm:gap-6">
        <PageHeader eyebrow="Hesap" title="Bildirimler" />
        <SignedOutCard
          icon={BellOff}
          title="Bildirimler için giriş yap"
          description="Beğeniler, yanıtlar, bahsetmeler ve takipler tek akışta toplanır."
          bullets={[
            "Biri gönderini beğendiğinde ya da yanıtladığında anında haberin olur.",
            "Takip isteklerini ve yeni takipçilerini buradan görürsün.",
            "Hangi türde bildirim alacağını tek tek kapatabilirsin.",
          ]}
          next="/bildirimler"
        />
      </Page>
    );
  }

  // Sayfa yalnızca okur: okundu işaretlemesi kullanıcının "Tümünü okundu işaretle" eylemine bağlı.
  const groups = await listNotificationItems(user.id);
  const unread = groups.filter((group) => !group.read).length;
  const followRequests = user.isPrivate ? await listPendingFollowRequests(user.id).catch(() => []) : [];

  const active: NotificationFilter =
    FILTERS.find((item) => item.id === tur) ?? { id: "all", label: "Tümü", icon: Bell, types: null };
  const filtered = active.types
    ? groups.filter((group) => (active.types as readonly string[]).includes(group.type))
    : active.unreadOnly
      ? groups.filter((group) => !group.read)
      : groups;
  const days = groupByDay(filtered);

  return (
    <Page className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Hesap"
        title="Bildirimler"
        description="Beğeniler, yanıtlar, bahsetmeler ve takipler — güne göre gruplanmış."
        actions={
          <ButtonLink href="/ayarlar?bolum=bildirimler" variant="secondary" size="sm" icon={Settings2}>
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
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            {followRequests.length > 0 ? (
              <section aria-label="Takip istekleri" className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold">Takip istekleri</h2>
                  <p className="text-xs tabular-nums text-muted-foreground">{followRequests.length} istek</p>
                </div>
                <Panel padded={false} className="overflow-hidden">
                  <ul className="divide-y divide-border/60">
                    {followRequests.map((request) =>
                      request.username ? (
                        <FollowRequestRow
                          key={request.requesterId}
                          requesterId={request.requesterId}
                          username={request.username}
                        />
                      ) : null,
                    )}
                  </ul>
                </Panel>
              </section>
            ) : null}

            {/* Süzgeç: uzun listede kaybolmasın diye mobilde üst çubuğun altına yapışır. */}
            <div className="rail sticky top-[calc(var(--header-h)+0.25rem)] z-10 -mx-1 gap-2 rounded-surface bg-background/85 px-1 py-1.5 backdrop-blur-md">
              {FILTERS.map((item) => {
                const Icon = item.icon;
                const count = item.types
                  ? groups.filter((group) => (item.types as readonly string[]).includes(group.type)).length
                  : item.unreadOnly
                    ? groups.filter((group) => !group.read).length
                    : groups.length;
                const selected = active.id === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.id === "all" ? "/bildirimler" : `/bildirimler?tur=${item.id}`}
                    aria-current={selected ? "page" : undefined}
                    className="chip"
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {item.label}
                    <span className="tabular-nums opacity-70">{count}</span>
                  </Link>
                );
              })}
            </div>

            {unread > 0 ? (
              <Callout
                icon={BellRing}
                className="border-primary/25 bg-primary/[0.06] text-primary"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <p>
                    <span className="font-semibold tabular-nums">{unread} yeni bildirim</span>{" "}
                    <span className="text-xs opacity-80">
                      sen temizleyene kadar okunmamış kalır.
                    </span>
                  </p>
                  <MarkAllReadButton count={unread} />
                </div>
              </Callout>
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="Bu türde bildirim yok"
                description="Başka bir süzgeç seçerek tüm bildirimlerini görebilirsin."
                action={
                  <ButtonLink href="/bildirimler" variant="secondary" size="sm">
                    Tüm bildirimler
                  </ButtonLink>
                }
              />
            ) : null}

            {days.map((day) => (
              <section key={day.label} aria-label={day.label} className="flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold">{day.label}</h2>
                  <p className="text-xs tabular-nums text-muted-foreground">{day.items.length} bildirim</p>
                </div>
                <Panel padded={false} className="overflow-hidden">
                  <ul className="divide-y divide-border/60">
                    {day.items.map((group) => {
                      const meta = TYPES[group.type] ?? { icon: Bell, tone: "accent" as const };
                      const Icon = meta.icon;
                      const username = group.actors[0]?.username;
                      const initial = (username ?? "?").slice(0, 1).toLocaleUpperCase("tr");
                      return (
                        <li key={group.id}>
                          <NotificationLink
                            href={hrefFor(group)}
                            targetId={group.targetType === "post" ? group.targetId : null}
                            className={cn(
                              "flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              !group.read && "bg-primary/[0.05]",
                            )}
                          >
                            <span className="relative shrink-0" aria-hidden="true">
                              <span className="grid size-10 place-items-center rounded-control border bg-secondary text-sm font-semibold text-foreground">
                                {initial}
                              </span>
                              <span
                                className={cn(
                                  "absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-[0.25rem] ring-2 ring-card",
                                  TONE_STYLES[meta.tone],
                                )}
                              >
                                <Icon className="size-3" />
                              </span>
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="block break-words text-sm leading-snug">
                                <span className="font-semibold">{summarizeActors(group)}</span> {notificationText(group.type)}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">
                                <LocalTime iso={group.createdAt} mode="datetime" />
                              </span>
                              {group.body ? (
                                <span className="mt-1.5 block rounded-control border border-border bg-muted/40 px-2.5 py-2 text-xs leading-relaxed text-foreground/85">
                                  {group.body}
                                </span>
                              ) : null}
                              {group.target ? (
                                <TargetPreview target={group.target} isReply={group.type === "reply"} />
                              ) : null}
                            </span>

                            {!group.read ? (
                              <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="Okunmadı" />
                            ) : null}
                          </NotificationLink>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              </section>
            ))}
          </div>

          <aside className="flex flex-col gap-3" aria-label="Bildirim kısayolları">
            <Panel className="flex flex-col gap-3">
              <SectionHeader title="Bildirim ayarları" eyebrow="Tercihler" />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Hangi türde bildirim alacağını, sessiz saatleri ve e-posta özetini ayarlardan yönetebilirsin.
              </p>
              <ButtonLink href="/ayarlar?bolum=bildirimler" variant="secondary" size="sm" icon={Settings2}>
                Tercihleri aç
              </ButtonLink>
            </Panel>

            <Panel className="flex flex-col gap-2">
              <SectionHeader title="Topluluk" eyebrow="Keşfet" />
              <Link
                href="/topluluk"
                className="press -mx-1 rounded-md px-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Akışa git
              </Link>
              <Link
                href="/takvim"
                className="press -mx-1 rounded-md px-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Yayın takvimi
              </Link>
              <Link
                href={`/u/${user.username ?? user.id}`}
                className="press -mx-1 rounded-md px-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Herkese açık profilim
              </Link>
            </Panel>
          </aside>
        </div>
      )}
    </Page>
  );
}
