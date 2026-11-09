import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { canViewProfilePosts, followStateFor } from "@serialanime/shared";
import { PostCard } from "@/components/community/PostCard";
import Link from "next/link";
import { FollowButton } from "@/components/social/FollowButton";
import { PresenceDot } from "@/components/social/PresenceDot";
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
    <div className="flex flex-col gap-4 py-5">
      {gradient ? <div className="-mt-5 h-24 w-full rounded-b-card" style={{ background: gradient.value }} aria-hidden="true" /> : null}

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
            @{profile.username}
            <PresenceDot online={Boolean(online)} />
          </h1>
          <p className="mt-1 text-sm text-muted">
            <span className="font-semibold text-fg">{profile.followerCount}</span> takipçi ·{" "}
            <span className="font-semibold text-fg">{profile.followingCount}</span> takip
          </p>
        </div>
        <FollowButton username={profile.username} initialState={followState} />
        {sessionUser && followState !== "self" ? (
          <Link
            href={`/mesajlar/yeni?kullanici=${encodeURIComponent(profile.username)}`}
            className="flex h-11 items-center rounded-full bg-surface-2 px-5 text-sm font-semibold"
          >
            Mesaj gönder
          </Link>
        ) : null}
      </div>

      {profile.bio ? <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{profile.bio}</p> : null}

      {wrapped ? (
        <section className="rounded-card border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-muted">{monthLabelTr(wrappedPeriod)} Wrapped</h2>
          <div className="mt-2 grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="font-display text-xl font-bold">{wrapped.episodesWatched}</p>
              <p className="text-xs text-muted">bölüm</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold">{wrapped.hoursWatched}</p>
              <p className="text-xs text-muted">saat</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold">{wrapped.streakDays}</p>
              <p className="text-xs text-muted">gün seri</p>
            </div>
          </div>
        </section>
      ) : null}

      {!canSeePosts ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface p-8 text-center">
          <Lock className="size-8 text-muted" aria-hidden="true" />
          <p className="font-semibold">Bu hesap gizli</p>
          <p className="text-sm text-muted">Gönderileri görmek için takip etmen gerekiyor.</p>
        </div>
      ) : posts.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Henüz gönderi yok.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((post) => (
            <li key={post.id}>
              <PostCard post={post} mine={post.author.id === sessionUser?.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
