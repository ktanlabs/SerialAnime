import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Globe2,
  Info,
  LayoutGrid,
  ListVideo,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  UserRoundX,
} from "lucide-react";
import {
  LIST_VISIBILITY_LABELS,
  buildIdSlug,
  canViewProfilePosts,
  followStateFor,
  type ListVisibility,
} from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { ButtonLink, Callout, EmptyState, Page, Section } from "@/components/ui/kit";
import { getPresence } from "@/lib/community/realtime/presence";
import { monthLabelTr, wrappedWindow } from "@serialanime/shared";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";
import { getWatchStats } from "@/lib/profile/stats";
import { WatchStatsCard } from "@/components/profile/WatchStatsCard";
import { getPublicWrapped } from "@/lib/engagement/wrapped";
import { listUserPosts } from "@/lib/community/posts";
import { listMyLists } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";
import { getEnforcementState, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { LocalTime } from "@/components/calendar/LocalTime";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ sekme?: string }>;
}

const PROFILE_TABS = ["gonderiler", "listeler", "hakkinda"] as const;
type ProfileTab = (typeof PROFILE_TABS)[number];

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await findProfileByUsername(username);
  if (!profile) return { title: "Kullanıcı bulunamadı", robots: { index: false, follow: false } };
  return { title: `@${profile.username}`, robots: { index: false, follow: false } };
}

export default async function ProfilePage({ params, searchParams }: PageProps) {
  const { username } = await params;
  const { sekme } = await searchParams;
  const tab: ProfileTab = PROFILE_TABS.find((candidate) => candidate === sekme) ?? "gonderiler";
  const profile = await findProfileByUsername(username);
  if (!profile) notFound();

  const sessionUser = await getSessionUser();
  const [relation, online] = await Promise.all([
    getViewerRelation(sessionUser?.id ?? null, profile.id),
    profile.showOnlineStatus ? getPresence(profile.id) : Promise.resolve(null),
  ]);
  const followState = followStateFor(relation);
  const canSeePosts = canViewProfilePosts(
    { userId: profile.id, isPrivate: profile.isPrivate },
    relation,
  );

  /*
   * Yasak durumu profilde HERKESE görünür: yasaklı kullanıcının gönderileri gösterilmez, mesaj
   * düğmesi kaldırılır ve gerekçe/bitiş tarihi yazılır. Böylece "neden yazamıyorum?" sorusu
   * cevapsız kalmaz.
   */
  const [enforcement, sanctions] = await Promise.all([
    getEnforcementState(profile.id).catch(() => ({ muted: false, banned: false })),
    listSanctionsForUser(profile.id).catch(() => []),
  ]);
  // Yürürlükte olup olmadığına `getEnforcementState` karar verir (tarih karşılaştırması orada).
  // Burada yalnızca gösterilecek gerekçe/bitiş seçilir; render sırasında saat okunmaz.
  const banned = enforcement.banned;
  const activeBan = banned
    ? sanctions.find(
        (item) =>
          (item.type === "perma_ban" || item.type === "temp_ban") && item.revokedAt === null,
      )
    : undefined;

  const posts =
    canSeePosts && !banned ? await listUserPosts(profile.id, sessionUser?.id ?? null) : [];
  const [equipped, roleLabel, showcase, profileLists] = await Promise.all([
    getEquippedItems(profile.id),
    getRoleLabel(profile.id).catch(() => null),
    getProfileShowcase(profile.id, sessionUser?.viewer ?? null).catch(() => EMPTY_SHOWCASE),
    listMyLists(profile.id).catch(() => []),
  ]);
  const isSelfProfile = sessionUser?.id === profile.id;
  // Gizli listeler sahibinden başkasına gösterilmez.
  const visibleLists = profileLists.filter((list) => isSelfProfile || list.visibility === "public");
  const profileStyle = styleFromEquipped(equipped);
  // Gizli/gönderi görülemeyen hesapta izleme sayıları da gösterilmez; istatistik, gizlilik
  // ayarını aşmanın yolu olamaz.
  const watchStats =
    canSeePosts && !banned
      ? await getWatchStats(profile.id, sessionUser?.viewer ?? null).catch(() => null)
      : null;
  // Wrapped yalnızca ayın son 7 gününde ve yalnızca kullanıcı herkese açık yaptıysa görünür.
  const wrappedWindowNow = wrappedWindow();
  const wrapped =
    profile.wrappedPublic && wrappedWindowNow.isOpen
      ? await getPublicWrapped(profile.id, wrappedWindowNow.periodKey).catch(() => null)
      : null;

  const joinedLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(
    profile.createdAt,
  );
  const isSelf = sessionUser?.id === profile.id;

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <ProfileHero
        name={profile.username}
        handle={profile.username}
        image={profile.image}
        bio={profile.bio}
        style={profileStyle}
        roleLabel={roleLabel}
        banned={banned}
        isPrivate={profile.isPrivate}
        isSelf={isSelf}
        joinedLabel={`${joinedLabel} katıldı`}
        presence={<PresenceDot online={Boolean(online)} />}
        stats={[
          {
            value: profile.followerCount,
            label: "takipçi",
            href: `/u/${profile.username}/takipciler`,
          },
          {
            value: profile.followingCount,
            label: "takip",
            href: `/u/${profile.username}/takip`,
          },
          { value: posts.length, label: "gönderi" },
        ]}
        actions={
          isSelf ? (
            <ButtonLink href="/profil" size="sm" variant="secondary">
              Kendi profilim
            </ButtonLink>
          ) : banned ? (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-destructive/10 px-3 text-sm font-semibold text-destructive">
              Mesajlaşma kapalı
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <FollowButton username={profile.username} initialState={followState} />
              {sessionUser ? (
                <ButtonLink
                  href={`/mesajlar/yeni?kullanici=${encodeURIComponent(profile.username)}`}
                  variant="secondary"
                  size="sm"
                  icon={MessageSquare}
                >
                  Mesaj
                </ButtonLink>
              ) : null}
            </div>
          )
        }
      />

      {banned ? (
        <Callout tone="danger">
          <strong className="font-semibold">Bu hesap yasaklandı.</strong>{" "}
          {activeBan?.reason?.trim() ? activeBan.reason : "Gerekçe belirtilmedi."}{" "}
          {activeBan?.expiresAt ? (
            <>
              Yasağın bitişi: <LocalTime iso={activeBan.expiresAt} mode="datetime" />.
            </>
          ) : (
            "Bu kalıcı bir yasaklama."
          )}{" "}
          Yasak kalkana kadar bu hesap mesaj gönderemez ve gönderileri gösterilmez.
        </Callout>
      ) : null}

      {wrapped ? (
        <Link
          href="/wrapped"
          className="press flex items-center gap-3 rounded-xl bg-muted/40 p-4 hover:bg-muted/60"
        >
          <span
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary"
            aria-hidden="true"
          >
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {monthLabelTr(wrapped.periodKey)} Wrapped
            </span>
            <span className="block text-xs text-muted-foreground">
              {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat · {wrapped.streakDays}{" "}
              gün seri
            </span>
          </span>
          <span className="text-sm font-medium text-primary">Aç</span>
        </Link>
      ) : null}

      {/* Profil sekmeleri: gönderiler, listeler ve künye aynı sayfada, adresle ayrılır. */}
      <nav
        aria-label="Profil bölümleri"
        className="flex gap-1 overflow-hidden rounded-xl bg-muted/40 p-1 ring-1 ring-foreground/8"
      >
        {[
          { id: "gonderiler" as const, label: "Gönderiler", count: posts.length, icon: LayoutGrid },
          { id: "listeler" as const, label: "Listeler", count: visibleLists.length, icon: ListVideo },
          { id: "hakkinda" as const, label: "Hakkında", count: null, icon: Info },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <Link
              key={item.id}
              href={`/u/${profile.username}${item.id === "gonderiler" ? "" : `?sekme=${item.id}`}`}
              aria-current={active ? "page" : undefined}
              className={`press flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-background text-foreground shadow-sm ring-1 ring-foreground/8"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {item.count !== null && item.count > 0 ? (
                <span className="tabular-nums opacity-60">{item.count}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          {tab === "hakkinda" ? (
            <div className="flex flex-col gap-4">
              <ProfileShowcase showcase={showcase} isSelf={isSelf} />
              {watchStats ? <WatchStatsCard stats={watchStats} isSelf={isSelf} /> : null}
            </div>
          ) : null}

          {tab === "listeler" ? (
            visibleLists.length === 0 ? (
              <EmptyState
                icon={ListVideo}
                title="Herkese açık liste yok"
                description={
                  isSelfProfile
                    ? "Liste oluşturup herkese açık yaparsan burada görünür."
                    : "Bu hesap henüz bir listesini paylaşmadı."
                }
                action={
                  isSelfProfile ? (
                    <ButtonLink href="/listelerim/listeler" size="sm">
                      Liste oluştur
                    </ButtonLink>
                  ) : undefined
                }
              />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {visibleLists.map((list) => (
                  <li key={list.id}>
                    <Link
                      href={`/liste/${buildIdSlug(list.name, list.id)}`}
                      className="press group flex h-full flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/8 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                          <ListVideo className="size-4" aria-hidden="true" />
                        </span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                          {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{list.name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {list.description?.trim() || `${list.itemCount} anime · açıklama yok`}
                        </p>
                      </div>
                      <span className="mt-auto text-xs font-medium text-muted-foreground">
                        {list.itemCount} anime
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {tab === "gonderiler" ? (banned ? (
            <EmptyState
              icon={UserRoundX}
              title="Gönderiler gizli"
              description="Hesap yasaklı olduğu için gönderileri gösterilmiyor."
            />
          ) : !canSeePosts ? (
            <EmptyState
              icon={Lock}
              title="Bu hesap gizli"
              description="Gönderileri görmek için takip isteği göndermen ve onaylanması gerekiyor."
            />
          ) : posts.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Henüz gönderi yok"
              description="İlk paylaşım yapıldığında burada görünecek."
            />
          ) : (
            <Section
              title="Gönderiler"
              action={
                <Link
                  href="/topluluk"
                  className="press text-sm font-medium text-primary hover:underline"
                >
                  Toplulukta daha fazlası
                </Link>
              }
            >
              <ul className="flex flex-col gap-3">
                {posts.map((post) => (
                  <li key={post.id}>
                    <PostCard post={post} mine={post.author.id === sessionUser?.id} />
                  </li>
                ))}
              </ul>
            </Section>
          )) : null}
        </div>

        {tab === "hakkinda" ? (
        <aside
          className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
          aria-label="Profil bilgileri"
        >
          <div>
            <p className="eyebrow mb-2">Hakkında</p>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              {profile.bio?.trim() || `${profile.username} henüz bir tanıtım yazısı eklemedi.`}
            </p>
          </div>

          <dl className="flex flex-col gap-3 border-t border-border/60 pt-4 text-sm">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <dt className="sr-only">Katılım</dt>
              <dd className="text-muted-foreground">{joinedLabel} tarihinde katıldı</dd>
            </div>
            <div className="flex items-center gap-2.5">
              {roleLabel ? (
                <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <dt className="sr-only">Rol</dt>
              <dd className={roleLabel ? "font-medium text-primary" : "text-muted-foreground"}>
                {roleLabel ?? "Topluluk üyesi"}
              </dd>
            </div>
            <div className="flex items-center gap-2.5">
              {profile.isPrivate ? (
                <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Globe2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <dt className="sr-only">Gizlilik</dt>
              <dd className="text-muted-foreground">
                {profile.isPrivate ? "Gizli hesap" : "Herkese açık hesap"}
              </dd>
            </div>
            {online !== null ? (
              <div className="flex items-center gap-2.5">
                <PresenceDot online={Boolean(online)} />
                <dt className="sr-only">Durum</dt>
                <dd className="text-muted-foreground">
                  {online ? "Şu an çevrimiçi" : "Çevrimdışı"}
                </dd>
              </div>
            ) : null}
          </dl>

          {!isSelf && sessionUser && !banned ? (
            <ButtonLink
              href={`/mesajlar/yeni?kullanici=${encodeURIComponent(profile.username)}`}
              variant="secondary"
              size="sm"
              icon={MessageSquare}
              className="w-full"
            >
              Mesaj gönder
            </ButtonLink>
          ) : null}
        </aside>
        ) : null}
      </div>
    </Page>
  );
}
