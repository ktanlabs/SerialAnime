import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Globe2,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserRoundX,
  Users,
} from "lucide-react";
import { DELETED_USER_NAME, canViewProfilePosts, followStateFor, monthLabelTr, wrappedWindow } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { ProfileComments, ProfileRatings, ProfileReviews } from "@/components/profile/ProfileActivity";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { ButtonLink, Callout, EmptyState, Page } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { WatchStatsCard } from "@/components/profile/WatchStatsCard";
import { getPresence } from "@/lib/community/realtime/presence";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";
import { getWatchStats } from "@/lib/profile/stats";
import { getPublicWrapped } from "@/lib/engagement/wrapped";
import { listUserPosts } from "@/lib/community/posts";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";
import { getPermissionsForUser, getRoleLabel } from "@/lib/auth/rbac";
import { hasAnyPermission, type Permission } from "@serialanime/shared";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";
import { getEnforcementState, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { LocalTime } from "@/components/calendar/LocalTime";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await findProfileByUsername(username);
  if (!profile) return { title: "Kullanıcı bulunamadı", robots: { index: false, follow: false } };
  return { title: `@${profile.username}`, robots: { index: false, follow: false } };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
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

  const [enforcement, sanctions] = await Promise.all([
    getEnforcementState(profile.id).catch(() => ({ muted: false, banned: false })),
    listSanctionsForUser(profile.id).catch(() => []),
  ]);
  const banned = enforcement.banned;
  const frozen = Boolean(profile.frozenAt);
  const deleted = Boolean(profile.deletedAt);
  const deletionPending = !deleted && !frozen && Boolean(profile.deletionRequestedAt);
  const displayName = deleted ? DELETED_USER_NAME : profile.username;
  const activeBan = banned
    ? sanctions.find(
        (item) =>
          (item.type === "perma_ban" || item.type === "temp_ban") && item.revokedAt === null,
      )
    : undefined;

  const canShowContent = canSeePosts && !frozen && !deleted && !deletionPending;
  const posts = canShowContent ? await listUserPosts(profile.id, sessionUser?.id ?? null) : [];
  const [equipped, roleLabel, showcase, listsResult] = await Promise.all([
    getEquippedItems(profile.id),
    getRoleLabel(profile.id).catch(() => null),
    getProfileShowcase(profile.id, sessionUser?.viewer ?? null).catch(() => EMPTY_SHOWCASE),
    listMyLists(profile.id, undefined, { covers: 3 })
      .then((lists) => ({ lists, failed: false as const }))
      .catch((error: unknown) => {
        console.error("[profil] listeler okunamadı", profile.id, error);
        return { lists: [] as ListSummary[], failed: true as const };
      }),
  ]);
  const profileLists = listsResult.lists;
  const listsFailed = listsResult.failed;
  const isSelfProfile = sessionUser?.id === profile.id;
  const visibleLists = canShowContent
    ? profileLists.filter((list) => isSelfProfile || list.visibility === "public")
    : [];
  const profileStyle = styleFromEquipped(equipped);
  const watchStats = canShowContent
    ? await getWatchStats(profile.id, sessionUser?.viewer ?? null).catch(() => null)
    : null;
  const wrappedWindowNow = wrappedWindow();
  const wrapped =
    profile.wrappedPublic && wrappedWindowNow.isOpen
      ? await getPublicWrapped(profile.id, wrappedWindowNow.periodKey).catch(() => null)
      : null;

  const joinedLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(
    profile.createdAt,
  );
  const isSelf = sessionUser?.id === profile.id;
  const viewerPermissions = sessionUser
    ? await getPermissionsForUser(sessionUser.id).catch(() => new Set<Permission>())
    : new Set<Permission>();
  const canModerateUser = hasAnyPermission(viewerPermissions, ["users.warn", "users.mute", "users.ban"]);

  const about = (
    <div className="flex flex-col gap-5">
      <ProfileShowcase showcase={showcase} isSelf={isSelf} />
      {watchStats ? <WatchStatsCard stats={watchStats} isSelf={isSelf} /> : null}

      <div className="flex flex-col gap-4">
        <div>
          <p className="kicker mb-1.5">Hakkında</p>
          <p className="text-[0.9375rem] leading-relaxed text-foreground/85 text-pretty">
            {profile.bio?.trim() || `${profile.username} henüz bir tanıtım yazısı eklemedi.`}
          </p>
        </div>

        <dl className="flex flex-col gap-2.5 border-t border-border/60 pt-4 text-sm">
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
              <dd className="text-muted-foreground">{online ? "Şu an çevrimiçi" : "Çevrimdışı"}</dd>
            </div>
          ) : null}
        </dl>

      </div>
    </div>
  );

  const postsContent = deleted ? (
    <EmptyState
      icon={UserRoundX}
      title="Silinen Kullanıcı"
      description="Bu hesap kapatıldı veya silindi."
    />
  ) : frozen ? (
    <EmptyState
      icon={Lock}
      title="Bu hesap donduruldu"
      description="Hesap sahibi hesabını dondurdu. Yeniden etkinleştirene kadar içerikler görünmez."
    />
  ) : deletionPending ? (
    <EmptyState
      icon={UserRoundX}
      title="Bu hesap silinme sürecinde"
      description="Hesap sahibi hesabını silmek üzere. Süreç tamamlanana kadar içerikler gizlenir."
    />
  ) : !canSeePosts ? (
    <EmptyState
      icon={Lock}
      title="Bu hesap gizli"
      description="Gönderileri görmek için takip isteği göndermen ve onaylanması gerekiyor."
    />
  ) : posts.length === 0 ? (
    <EmptyState icon={MessageSquare} title="Henüz gönderi yok" description="İlk paylaşım yapıldığında burada görünecek." />
  ) : (
    <ul className="flex flex-col gap-3">
      {posts.map((post) => (
        <li key={post.id}>
          <PostCard post={post} mine={post.author.id === sessionUser?.id} />
        </li>
      ))}
    </ul>
  );

  const listsContent = listsFailed ? (
    <ErrorState
      title="Listeler okunamadı"
      description="Liste sorgusu tamamlanamadı. Sayfayı yeniden yüklemek profilini ve sekmelerini korur."
    />
  ) : visibleLists.length === 0 ? (
    <EmptyState
      icon={Lock}
      title="Herkese açık liste yok"
      description={
        isSelfProfile
          ? "Liste oluşturup herkese açık yaparsan burada görünür."
          : "Bu hesap henüz bir listesini paylaşmadı."
      }
    />
  ) : (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {visibleLists.map((list) => (
        <li key={list.id} className="min-w-0">
          <ListSummaryCard list={list} />
        </li>
      ))}
    </ul>
  );

  return (
    <Page width="wide" className="gap-4 sm:gap-6">
      <ProfileHero
        name={displayName}
        handle={deleted ? "silinen-kullanici" : profile.username}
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
          { value: profile.followerCount, label: "takipçi", href: `/u/${profile.username}/takipciler` },
          { value: profile.followingCount, label: "takip", href: `/u/${profile.username}/takip` },
          { value: posts.length, label: "gönderi" },
        ]}
        actions={
          deleted || frozen || deletionPending ? undefined : isSelf ? (
            <ButtonLink href="/profil" size="sm" variant="secondary">
              Kendi profilim
            </ButtonLink>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <FollowButton username={profile.username} initialState={followState} />
              {canModerateUser ? (
                <ModerationMenu username={profile.username} className="bg-secondary" />
              ) : null}
              {sessionUser && canSeePosts ? (
                <ButtonLink
                  href={`/mesajlar/yeni?kullanici=${encodeURIComponent(profile.username)}`}
                  variant="secondary"
                  className="h-9 px-4 text-[0.8125rem]"
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  Mesaj
                </ButtonLink>
              ) : null}
            </div>
          )
        }
      />

      {deleted ? (
        <Callout tone="info">
          <strong className="font-semibold">Silinen Kullanıcı.</strong> Bu hesap kapatıldı veya silindi.
        </Callout>
      ) : frozen ? (
        <Callout tone="info">
          <strong className="font-semibold">Bu hesap donduruldu.</strong> Hesap sahibi hesabını dondurdu;
          yeniden etkinleştirene kadar içerikleri görünmez ve mesaj gönderilemez.
        </Callout>
      ) : deletionPending ? (
        <Callout tone="info">
          <strong className="font-semibold">Bu hesap silinme sürecinde.</strong> Silme talebi geri alınırsa
          hesap yeniden görünür olur.
        </Callout>
      ) : banned ? (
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
          Yasak kalkana kadar bu hesap etkileşimlerde bulunamaz.
        </Callout>
      ) : null}

      <ProfileTabs
        items={[
          {
            id: "hakkinda",
            label: "Hakkında",
            content: (
              <div className="flex flex-col gap-5">
                {about}
                {wrapped ? (
                  <Link
                    href="/wrapped"
                    className="press flex items-center gap-3 rounded-surface border border-border bg-card p-3.5 shadow-surface hover:bg-secondary/60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary/12 text-primary" aria-hidden="true">
                      <Sparkles className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{monthLabelTr(wrapped.periodKey)} Wrapped</span>
                      <span className="block text-xs text-muted-foreground">
                        {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat
                      </span>
                    </span>
                  </Link>
                ) : null}
              </div>
            ),
          },
          { id: "gonderiler", label: "Gönderiler", count: posts.length, content: postsContent },
          { id: "listeler", label: "Listeler", count: visibleLists.length, content: listsContent },
          {
            id: "puanlamalar",
            label: "Puanlamalar",
            content:
              canShowContent ? (
                <ProfileRatings userId={profile.id} />
              ) : (
                <p className="text-sm text-muted-foreground">Puanlamalar gizli.</p>
              ),
          },
          {
            id: "incelemeler",
            label: "İncelemeler",
            content:
              canShowContent ? (
                <ProfileReviews userId={profile.id} />
              ) : (
                <p className="text-sm text-muted-foreground">İncelemeler gizli.</p>
              ),
          },
          {
            id: "yorumlar",
            label: "Yorumlar",
            content:
              canShowContent ? (
                <ProfileComments userId={profile.id} />
              ) : (
                <p className="text-sm text-muted-foreground">Yorumlar gizli.</p>
              ),
          },
        ]}
      />
    </Page>
  );
}
