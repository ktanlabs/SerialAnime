import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Lock, MessageSquare, Sparkles } from "lucide-react";
import { canViewProfilePosts, followStateFor } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { Avatar, Badge, ButtonLink, EmptyState, PageHeader, Panel, SectionHeader, Stat } from "@/components/ui/kit";
import { getPresence } from "@/lib/community/realtime/presence";
import { getMarketItem, monthLabelTr, wrappedWindow } from "@serialanime/shared";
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
  const gradient = equipped.profile_gradient ? getMarketItem(equipped.profile_gradient) : null;
  const profileStyle = styleFromEquipped(equipped);
  // Wrapped yalnızca ayın son 7 gününde ve yalnızca kullanıcı herkese açık yaptıysa görünür.
  const wrappedWindowNow = wrappedWindow();
  const wrapped = profile.wrappedPublic && wrappedWindowNow.isOpen
    ? await getPublicWrapped(profile.id, wrappedWindowNow.periodKey).catch(() => null)
    : null;

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Profil"
        title={`@${profile.username}`}
        description={profile.isPrivate ? "Gizli hesap — gönderiler yalnızca onaylı takipçilere görünür." : "Topluluk profili."}
      />

      <Panel padded={false} className="overflow-hidden">
        <div
          className="relative h-24 w-full sm:h-32"
          style={{ background: gradient ? gradient.value : "var(--accent-soft)" }}
          aria-hidden="true"
        >
          <span className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
        </div>
        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
          <div className="-mt-9 flex flex-wrap items-end justify-between gap-3">
            <Avatar name={profile.username} size="lg" className={profileStyle.frameClass || "ring-4 ring-[var(--surface)]"} />
            <div className="flex items-center gap-2 pb-1">
              <FollowButton username={profile.username} initialState={followState} />
              {sessionUser && followState !== "self" ? (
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
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
              <span className={profileStyle.nameClass}>@{profile.username}</span>
              <PresenceDot online={Boolean(online)} />
            </h2>
            {profile.isPrivate ? (
              <Badge>
                <Lock className="size-3" aria-hidden="true" />
                Gizli hesap
              </Badge>
            ) : null}
          </div>

          {profile.bio ? <p className="mt-3 whitespace-pre-line text-[0.95rem] leading-relaxed">{profile.bio}</p> : null}

          <dl className="mt-4 grid max-w-sm grid-cols-3 gap-2 rounded-[var(--radius-card)] border border-line bg-surface-2/50 p-3">
            <Stat value={profile.followerCount} label="takipçi" />
            <Stat value={profile.followingCount} label="takip" />
            <Stat value={posts.length} label="gönderi" />
          </dl>
        </div>
      </Panel>

      {wrapped ? (
        <Link
          href="/wrapped"
          className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm transition-colors hover:border-accent/40"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-base font-bold">{monthLabelTr(wrapped.periodKey)} Wrapped</span>
            <span className="block text-xs text-muted">
              {wrapped.episodesWatched} bölüm · {wrapped.hoursWatched} saat · {wrapped.streakDays} gün seri
            </span>
          </span>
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
