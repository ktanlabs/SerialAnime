import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Lock, MessageSquare, Sparkles } from "lucide-react";
import { canViewProfilePosts, followStateFor } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { ButtonLink, EmptyState, SectionHeader } from "@/components/ui/kit";
import { getPresence } from "@/lib/community/realtime/presence";
import { monthLabelTr, wrappedWindow } from "@serialanime/shared";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { getPublicWrapped } from "@/lib/engagement/wrapped";
import { listUserPosts } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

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
  const equipped = await getEquippedItems(profile.id);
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
    <div className="flex flex-col gap-4 py-4">
      <ProfileHero
        name={profile.username}
        handle={profile.username}
        image={profile.image}
        bio={profile.bio}
        style={profileStyle}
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
          className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm transition-colors hover:border-accent/40"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-base font-bold">{monthLabelTr(wrapped.periodKey)} Wrapped</span>
            <span className="block text-xs text-muted">
              {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat · {wrapped.streakDays} gün seri
            </span>
          </span>
          <span className="text-sm font-semibold text-accent">Aç</span>
        </Link>
      ) : null}

      {!canSeePosts ? (
        <EmptyState
          icon={Lock}
          title="Bu hesap gizli"
          description="Gönderileri görmek için takip isteği göndermen ve onaylanması gerekiyor."
        />
      ) : posts.length === 0 ? (
        <EmptyState icon={MessageSquare} title="Henüz gönderi yok" description="İlk paylaşımı yaptığında burada görünecek." />
      ) : (
        <section className="flex flex-col gap-2.5" aria-label="Gönderiler">
          <SectionHeader
            title="Gönderiler"
            action={
              <Link href="/topluluk" className="text-sm font-semibold text-accent hover:underline">
                Toplulukta daha fazlası
              </Link>
            }
          />
          <ul className="flex flex-col gap-3">
            {posts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} mine={post.author.id === sessionUser?.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
