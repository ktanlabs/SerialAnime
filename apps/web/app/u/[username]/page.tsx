import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Globe2, Lock, MessageSquare, ShieldCheck, Sparkles, Users } from "lucide-react";
import { canViewProfilePosts, followStateFor } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { ButtonLink, EmptyState, Page, Section } from "@/components/ui/kit";
import { getPresence } from "@/lib/community/realtime/presence";
import { monthLabelTr, wrappedWindow } from "@serialanime/shared";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { getPublicWrapped } from "@/lib/engagement/wrapped";
import { listUserPosts } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";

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

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params;
  const profile = await findProfileByUsername(username);
  if (!profile) notFound();

  const sessionUser = await getSessionUser();
  const [relation, online] = await Promise.all([
    getViewerRelation(sessionUser?.id ?? null, profile.id),
    profile.showOnlineStatus ? getPresence(profile.id) : Promise.resolve(null),
  ]);
  const followState = followStateFor(relation);
  const canSeePosts = canViewProfilePosts({ userId: profile.id, isPrivate: profile.isPrivate }, relation);

  const posts = canSeePosts ? await listUserPosts(profile.id, sessionUser?.id ?? null) : [];
  const [equipped, roleLabel] = await Promise.all([getEquippedItems(profile.id), getRoleLabel(profile.id).catch(() => null)]);
  const profileStyle = styleFromEquipped(equipped);
  // Wrapped yalnızca ayın son 7 gününde ve yalnızca kullanıcı herkese açık yaptıysa görünür.
  const wrappedWindowNow = wrappedWindow();
  const wrapped =
    profile.wrappedPublic && wrappedWindowNow.isOpen
      ? await getPublicWrapped(profile.id, wrappedWindowNow.periodKey).catch(() => null)
      : null;

  const joinedLabel = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(profile.createdAt);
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
        isPrivate={profile.isPrivate}
        isSelf={isSelf}
        joinedLabel={`${joinedLabel} katıldı`}
        presence={<PresenceDot online={Boolean(online)} />}
        stats={[
          { value: profile.followerCount, label: "takipçi" },
          { value: profile.followingCount, label: "takip" },
          { value: posts.length, label: "gönderi" },
        ]}
        actions={
          isSelf ? (
            <ButtonLink href="/profil" size="sm" variant="secondary">
              Kendi profilim
            </ButtonLink>
          ) : (
            <div className="flex items-center gap-2">
              <FollowButton username={profile.username} initialState={followState} />
              {sessionUser ? (
                <ButtonLink
                  href={`/mesajlar/@${encodeURIComponent(profile.username)}`}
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

      {wrapped ? (
        <Link
          href="/wrapped"
          className="press flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:border-line-strong"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-field)] bg-accent-soft text-accent" aria-hidden="true">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{monthLabelTr(wrapped.periodKey)} Wrapped</span>
            <span className="block text-xs text-muted-foreground">
              {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat · {wrapped.streakDays} gün seri
            </span>
          </span>
          <span className="text-sm font-medium text-accent">Aç</span>
        </Link>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-8">
        <div className="min-w-0">
          {!canSeePosts ? (
            <EmptyState
              icon={Lock}
              title="Bu hesap gizli"
              description="Gönderileri görmek için takip isteği göndermen ve onaylanması gerekiyor."
            />
          ) : posts.length === 0 ? (
            <EmptyState icon={MessageSquare} title="Henüz gönderi yok" description="İlk paylaşım yapıldığında burada görünecek." />
          ) : (
            <Section
              title="Gönderiler"
              action={
                <Link href="/topluluk" className="press text-sm font-medium text-accent hover:underline">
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
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]" aria-label="Profil bilgileri">
          <div>
            <p className="eyebrow mb-2">Hakkında</p>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              {profile.bio?.trim() || `${profile.username} henüz bir tanıtım yazısı eklemedi.`}
            </p>
          </div>

          <dl className="flex flex-col gap-3 border-t border-line pt-4 text-sm">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <dt className="sr-only">Katılım</dt>
              <dd className="text-muted-foreground">{joinedLabel} tarihinde katıldı</dd>
            </div>
            <div className="flex items-center gap-2.5">
              {roleLabel ? (
                <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden="true" />
              ) : (
                <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <dt className="sr-only">Rol</dt>
              <dd className={roleLabel ? "font-medium text-accent" : "text-muted-foreground"}>{roleLabel ?? "Topluluk üyesi"}</dd>
            </div>
            <div className="flex items-center gap-2.5">
              {profile.isPrivate ? (
                <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Globe2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <dt className="sr-only">Gizlilik</dt>
              <dd className="text-muted-foreground">{profile.isPrivate ? "Gizli hesap" : "Herkese açık hesap"}</dd>
            </div>
            {online !== null ? (
              <div className="flex items-center gap-2.5">
                <PresenceDot online={Boolean(online)} />
                <dt className="sr-only">Durum</dt>
                <dd className="text-muted-foreground">{online ? "Şu an çevrimiçi" : "Çevrimdışı"}</dd>
              </div>
            ) : null}
          </dl>

          {!isSelf && sessionUser ? (
            <ButtonLink
              href={`/mesajlar/@${encodeURIComponent(profile.username)}`}
              variant="secondary"
              size="sm"
              icon={MessageSquare}
              className="w-full"
            >
              Mesaj gönder
            </ButtonLink>
          ) : null}
        </aside>
      </div>
    </Page>
  );
}
