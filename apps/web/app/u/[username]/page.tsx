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
import { canViewProfilePosts, followStateFor, monthLabelTr, wrappedWindow } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { ProfileSections } from "@/components/profile/ProfileSections";
import { ProfileComments, ProfileRatings, ProfileReviews } from "@/components/profile/ProfileActivity";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { ButtonLink, Callout, EmptyState, Page } from "@/components/ui/kit";
import { GENRE_LABELS } from "@serialanime/shared";
import { ErrorState } from "@/components/ui/ErrorState";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { WatchStatsCard } from "@/components/profile/WatchStatsCard";
import { getPresence } from "@/lib/community/realtime/presence";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";
import { getGenreShares, getWatchStats } from "@/lib/profile/stats";
import { getPublicWrapped } from "@/lib/engagement/wrapped";
import { listUserPosts } from "@/lib/community/posts";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";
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
  const activeBan = banned
    ? sanctions.find(
        (item) =>
          (item.type === "perma_ban" || item.type === "temp_ban") && item.revokedAt === null,
      )
    : undefined;

  const posts = canSeePosts && !banned ? await listUserPosts(profile.id, sessionUser?.id ?? null) : [];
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
  const visibleLists = profileLists.filter((list) => isSelfProfile || list.visibility === "public");
  const profileStyle = styleFromEquipped(equipped);
  const watchStats =
    canSeePosts && !banned
      ? await getWatchStats(profile.id, sessionUser?.viewer ?? null).catch(() => null)
      : null;
  const genreShares =
    canSeePosts && !banned
      ? await getGenreShares(profile.id, sessionUser?.viewer ?? null).catch(() => [])
      : [];
  const wrappedWindowNow = wrappedWindow();
  const wrapped =
    profile.wrappedPublic && wrappedWindowNow.isOpen
      ? await getPublicWrapped(profile.id, wrappedWindowNow.periodKey).catch(() => null)
      : null;

  const joinedLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(
    profile.createdAt,
  );
  const isSelf = sessionUser?.id === profile.id;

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
      </div>
    </div>
  );

  const postsContent = banned ? (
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
          { value: profile.followerCount, label: "takipçi", href: `/u/${profile.username}/takipciler` },
          { value: profile.followingCount, label: "takip", href: `/u/${profile.username}/takip` },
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

      {watchStats ? (
        <dl className="grid grid-cols-3 divide-x divide-border rounded-surface border border-border bg-card py-3.5 shadow-surface">
          {[
            { value: watchStats.animeStarted, label: "anime" },
            { value: watchStats.episodesWatched, label: "bölüm" },
            { value: watchStats.hoursWatched, label: "saat" },
          ].map((cell) => (
            <div key={cell.label} className="flex flex-col-reverse items-center gap-0.5 px-2 text-center">
              <dt className="text-[0.75rem] text-muted-foreground">{cell.label}</dt>
              <dd className="text-[1.5rem] font-bold leading-none tabular-nums tracking-[-0.03em]">
                {cell.value.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {genreShares.length > 0 ? (
        <div className="no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-[0.78rem] text-muted-foreground">En çok izlediği</span>
          {genreShares.map((share) => (
            <Link key={share.genre} href={`/anime?tur=${encodeURIComponent(share.genre)}`} className="chip">
              {GENRE_LABELS[share.genre as keyof typeof GENRE_LABELS] ?? share.genre}
              <span className="text-muted-foreground">%{share.percent}</span>
            </Link>
          ))}
        </div>
      ) : null}

      {wrapped ? (
        <Link
          href="/wrapped"
          className="press flex items-center gap-3 rounded-surface border border-border bg-card p-3.5 shadow-surface hover:bg-secondary/60"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/12 text-primary" aria-hidden="true">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{monthLabelTr(wrapped.periodKey)} Wrapped</span>
            <span className="block text-xs text-muted-foreground">
              {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat · {wrapped.streakDays} gün seri
            </span>
          </span>
          <span className="text-sm font-medium text-primary">Aç</span>
        </Link>
      ) : null}

      <ProfileSections
        defaultOpen="hakkinda"
        items={[
          { id: "hakkinda", label: "Hakkında", icon: "details", content: about },
          { id: "gonderiler", label: "Gönderiler", icon: "comments", count: posts.length, content: postsContent },
          { id: "listeler", label: "Listeler", icon: "lists", count: visibleLists.length, content: listsContent },
          {
            id: "puanlamalar",
            label: "Puanlamalar",
            icon: "ratings",
            content: canSeePosts && !banned ? (
              <ProfileRatings userId={profile.id} />
            ) : (
              <p className="text-sm text-muted-foreground">Puanlamalar gizli.</p>
            ),
          },
          {
            id: "incelemeler",
            label: "İncelemeler",
            icon: "reviews",
            content: canSeePosts && !banned ? (
              <ProfileReviews userId={profile.id} />
            ) : (
              <p className="text-sm text-muted-foreground">İncelemeler gizli.</p>
            ),
          },
          {
            id: "yorumlar",
            label: "Yorumlar",
            icon: "comments",
            content: canSeePosts && !banned ? (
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
