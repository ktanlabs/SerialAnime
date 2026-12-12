import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Users, UserRoundSearch } from "lucide-react";
import { FollowButton } from "@/components/social/FollowButton";
import {
  Avatar,
  ButtonLink,
  EmptyState,
  Page,
  PageHeader,
  Panel,
  TabsNav,
} from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import {
  findProfileByUsername,
  getViewerRelation,
  listFollowConnections,
  type FollowDirection,
} from "@/lib/community/social";

interface FollowConnectionsPageProps {
  username: string;
  direction: FollowDirection;
}

/**
 * Bir profilin takipçileri / takip ettikleri.
 *
 * Aynı yüzey iki yönde de kullanılır: sekmeler yön değiştirir, liste tek yüzeyde
 * ayraçlarla akar. Gizli hesapta liste, profil gönderileriyle aynı kurala tabidir.
 */
export async function FollowConnectionsPage({ username, direction }: FollowConnectionsPageProps) {
  const profile = await findProfileByUsername(username);
  if (!profile) notFound();

  const viewer = await getSessionUser();
  const relation = await getViewerRelation(viewer?.id ?? null, profile.id);
  const isSelf = viewer?.id === profile.id;
  const visible = !profile.isPrivate || isSelf || relation.edge === "following";
  const connections = visible ? await listFollowConnections(profile.id, direction, viewer?.id ?? null) : [];

  const isFollowers = direction === "followers";
  const title = isFollowers ? "Takipçiler" : "Takip edilenler";
  const count = isFollowers ? profile.followerCount : profile.followingCount;
  const description = isFollowers
    ? `@${profile.username} hesabını takip eden ${count} kişi.`
    : `@${profile.username} hesabının takip ettiği ${count} kişi.`;

  return (
    <Page className="gap-5 sm:gap-6">
      <Link
        href={`/u/${profile.username}`}
        className="press -mb-1 inline-flex w-fit items-center gap-1.5 rounded-control text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        @{profile.username}
      </Link>

      <PageHeader eyebrow="Topluluk" title={title} description={description} />

      <TabsNav
        label="Takip listeleri"
        items={[
          {
            href: `/u/${profile.username}/takipciler`,
            label: `Takipçiler (${profile.followerCount})`,
            active: isFollowers,
          },
          {
            href: `/u/${profile.username}/takip`,
            label: `Takip edilenler (${profile.followingCount})`,
            active: !isFollowers,
          },
        ]}
      />

      {!visible ? (
        <EmptyState
          icon={Lock}
          title="Bu liste gizli"
          description="Gizli hesapların takip listeleri yalnızca hesap sahibine ve onaylı takipçilerine görünür."
          action={
            <ButtonLink href={`/u/${profile.username}`} variant="secondary" size="sm">
              Profile dön
            </ButtonLink>
          }
        />
      ) : connections.length === 0 ? (
        <EmptyState
          icon={isFollowers ? Users : UserRoundSearch}
          title={isFollowers ? "Henüz takipçi yok" : "Henüz takip edilen yok"}
          description={
            isFollowers
              ? `@${profile.username} henüz takipçi kazanmadı. Profilini paylaşarak başlayabilirsin.`
              : `@${profile.username} henüz kimseyi takip etmiyor.`
          }
          action={
            <ButtonLink href={`/u/${profile.username}`} variant="secondary" size="sm">
              Profile dön
            </ButtonLink>
          }
        />
      ) : (
        <Panel padded={false} className="overflow-hidden">
          <ul className="divide-y divide-border/60">
            {connections.map((connection) => (
              <li key={connection.id} className="flex items-center gap-3 px-4 py-3">
                <Link
                  href={`/u/${connection.username}`}
                  className="press flex min-w-0 flex-1 items-center gap-3 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar name={connection.username} src={connection.image} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      @{connection.username}
                      {connection.isPrivate ? (
                        <>
                          <Lock className="size-3 text-muted-foreground" aria-hidden="true" />
                          <span className="sr-only">Gizli hesap</span>
                        </>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {connection.bio?.trim() || connection.name}
                    </span>
                  </span>
                </Link>

                {viewer ? (
                  <FollowButton username={connection.username} initialState={connection.followState} />
                ) : (
                  <ButtonLink href={`/u/${connection.username}`} variant="secondary" size="sm">
                    Profil
                  </ButtonLink>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
}
