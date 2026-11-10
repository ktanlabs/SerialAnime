import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Lock, MessageSquare, Sparkles } from "lucide-react";
import { canViewProfilePosts, followStateFor } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
import { Avatar, Badge, ButtonLink, EmptyState, Panel, Stat } from "@/components/ui/kit";
import { getPresence } from "@/lib/community/realtime/presence";
import { getMarketItem, monthLabelTr, previousMonthKey } from "@serialanime/shared";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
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
  const wrappedPeriod = previousMonthKey();
  const wrapped = profile.wrappedPublic ? await getPublicWrapped(profile.id, wrappedPeriod).catch(() => null) : null;

  return (
    <div className="flex flex-col gap-5 py-5">
      <Panel className="overflow-hidden p-0">
        <div
          className="h-24 w-full sm:h-32"
          style={{ background: gradient ? gradient.value : "var(--accent-soft)" }}
          aria-hidden="true"
        />
        <div className="px-4 pb-4 sm:px-5">
          <div className="-mt-9 flex items-end justify-between gap-3">
            <Avatar name={profile.username} size="lg" className="ring-4 ring-[var(--surface)]" />
            <div className="flex items-center gap-2 pb-1">
              <FollowButton username={profile.username} initialState={followState} />
              {sessionUser && followState !== "self" ? (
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
          </div>

          <h1 className="mt-3 flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
            @{profile.username}
            <PresenceDot online={Boolean(online)} />
          </h1>
          {profile.isPrivate ? (
            <div className="mt-1.5">
              <Badge tone="neutral">
                <Lock className="size-3" aria-hidden="true" />
                Gizli hesap
              </Badge>
            </div>
          ) : null}

          <div className="mt-4 flex max-w-xs items-center gap-6">
            <Stat value={profile.followerCount} label="takipçi" />
            <Stat value={profile.followingCount} label="takip" />
            <Stat value={posts.length} label="gönderi" />
          </div>

          {profile.bio ? <p className="mt-4 whitespace-pre-line text-[0.95rem] leading-relaxed">{profile.bio}</p> : null}
        </div>
      </Panel>

      {wrapped ? (
        <Panel>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">{monthLabelTr(wrappedPeriod)} Wrapped</h2>
            <Sparkles className="size-4 text-mikan" aria-hidden="true" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Stat value={wrapped.episodesWatched} label="bölüm" />
            <Stat value={wrapped.hoursWatched} label="saat" />
            <Stat value={wrapped.streakDays} label="gün seri" />
          </div>
        </Panel>
      ) : null}

      {!canSeePosts ? (
        <EmptyState
          icon={Lock}
          title="Bu hesap gizli"
          description="Gönderileri görmek için takip isteği göndermen ve onaylanması gerekiyor."
        />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="Henüz gönderi yok"
          description="İlk paylaşımı yaptığında burada görünecek."
        />
      ) : (
        <section className="flex flex-col gap-3" aria-label="Gönderiler">
          <h2 className="font-display text-lg font-bold">Gönderiler</h2>
          <ul className="flex flex-col gap-3">
            {posts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} mine={post.author.id === sessionUser?.id} />
              </li>
            ))}
          </ul>
          <p className="text-center text-xs text-muted">
            <Link href="/topluluk" className="font-semibold text-accent">
              Toplulukta daha fazlası
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
