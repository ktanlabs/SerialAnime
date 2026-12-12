import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListVideo, Sparkles } from "lucide-react";
import { GENRE_LABELS } from "@serialanime/shared";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { ProfileComments, ProfileRatings, ProfileReviews } from "@/components/profile/ProfileActivity";
import { ButtonLink, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { WatchStatsCard } from "@/components/profile/WatchStatsCard";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { db, eq, schema } from "@serialanime/db";
import { getBalance, getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";
import { getGenreShares, getWatchStats } from "@/lib/profile/stats";
import { getGenrePreferences } from "@/lib/profile/preferences";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

/** Listeler ayrı akar: kullanıcı başlığı beklemeden görür. */
async function MyLists({ userId }: { userId: string }) {
  let lists: ListSummary[] | null = null;
  try {
    lists = await listMyLists(userId, undefined, { covers: 3 });
  } catch (error) {
    console.error("[profil] listeler okunamadı", userId, error);
  }

  if (lists === null) {
    return (
      <ErrorState
        title="Listelerin okunamadı"
        description="Liste sorgusu tamamlanamadı. Sayfayı yeniden yüklemek yazdığın hiçbir şeyi kaybettirmez."
        action={
          <ButtonLink href="/listelerim" variant="secondary" size="sm">
            Listelerim
          </ButtonLink>
        }
      />
    );
  }

  if (lists.length === 0) {
    return (
      <EmptyState
        icon={ListVideo}
        title="Henüz listen yok"
        description="Bir liste oluştur, sonra anime ekle."
        action={
          <ButtonLink href="/listelerim" size="sm">
            İlk listeni oluştur
          </ButtonLink>
        }
      />
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {lists.map((list) => (
        <li key={list.id} className="min-w-0">
          <ListSummaryCard list={list} />
        </li>
      ))}
    </ul>
  );
}

const GENRE_COLORS = ["#1f7ae0", "#8b5cf6", "#22c55e", "#f59e0b", "#ec4899"] as const;

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;

  const [equipped, profileRows, myLists, balance, roleLabel, showcase, watchStats, genreShares] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        db
          .select({ bio: schema.user.bio, email: schema.user.email })
          .from(schema.user)
          .where(eq(schema.user.id, user.id))
          .limit(1)
          .catch(() => []),
        listMyLists(user.id).catch(() => []),
        getBalance(user.id).catch(() => ({ credits: 0, totalXp: 0 })),
        getRoleLabel(user.id).catch(() => null),
        getProfileShowcase(user.id, user.viewer).catch(() => EMPTY_SHOWCASE),
        getWatchStats(user.id, user.viewer).catch(() => null),
        getGenreShares(user.id, user.viewer).catch(() => []),
      ])
    : [{}, [], [], { credits: 0, totalXp: 0 }, null, EMPTY_SHOWCASE, null, []];

  const bio = profileRows[0]?.bio ?? null;
  const genrePreferences = user
    ? await getGenrePreferences(user.id).catch(() => ({ genres: [], completedAt: null }))
    : { genres: [], completedAt: null };
  const profileStyle = styleFromEquipped(equipped);
  const genres = genreShares.length > 0 ? genreShares.map((share) => ({ genre: share.genre, percent: share.percent })) : null;

  if (!user) {
    return (
      <Page>
        <PageHeader
          eyebrow="Hesabın"
          title="Profil"
          description="İzlediklerini takip et, liste oluştur ve toplulukla tartış."
        />
        <SignedOutCard
          icon={Sparkles}
          title="SerialAnime'ye katıl"
          description="Hesabınla birlikte günlüğün, listelerin ve topluluk kimliğin açılır."
          bullets={[
            "Kaldığın bölümden devam et, izleme geçmişin cihazlar arasında eşitlenir.",
            "İzlediklerini listelere ayır, sezonu takip et.",
            "Gönderi, yorum ve mesajlarla topluluğa katıl.",
          ]}
          next="/profil"
        />
      </Page>
    );
  }

  return (
    <Page width="wide" className="gap-4 sm:gap-5">
      <ProfileHero
        name={user.name}
        handle={handle ?? user.id}
        image={user.image}
        bio={bio}
        style={profileStyle}
        roleLabel={roleLabel}
        isPrivate={user.isPrivate}
        stats={[
          { value: myLists.length, label: "liste" },
          { value: balance.totalXp.toLocaleString("tr-TR"), label: "puan" },
          { value: balance.credits.toLocaleString("tr-TR"), label: "Sakura" },
        ]}
      />

      <ProfileTabs
        items={[
          {
            id: "genel",
            label: "Genel",
            content: (
              <div className="flex flex-col gap-5">
                <ProfileShowcase showcase={showcase} isSelf />

                {watchStats ? <WatchStatsCard stats={watchStats} isSelf /> : null}

                {genres || genrePreferences.genres.length > 0 ? (
                  <section aria-label="Türler" className="flex flex-col gap-2">
                    <h2 className="text-sm font-semibold">
                      {genres ? "En çok izlediği" : "Sevdiği türler"}
                    </h2>
                    <div className="no-scrollbar flex min-w-0 flex-wrap items-center gap-1.5">
                      {genres
                        ? genres.map((share, index) => (
                            <Link
                              key={share.genre}
                              href={`/anime?tur=${encodeURIComponent(share.genre)}`}
                              className="chip"
                            >
                              <span
                                aria-hidden="true"
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: GENRE_COLORS[index % GENRE_COLORS.length] }}
                              />
                              {GENRE_LABELS[share.genre as keyof typeof GENRE_LABELS] ?? share.genre}
                              <span className="text-muted-foreground">%{share.percent}</span>
                            </Link>
                          ))
                        : genrePreferences.genres.slice(0, 8).map((genre) => (
                            <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
                              {GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre}
                            </Link>
                          ))}
                    </div>
                  </section>
                ) : null}
              </div>
            ),
          },
          {
            id: "listeler",
            label: "Listeler",
            count: myLists.length,
            content: (
              <Suspense
                fallback={
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden="true">
                    {[0, 1].map((key) => (
                      <Skeleton key={key} className="h-[13.5rem] rounded-surface" />
                    ))}
                  </div>
                }
              >
                <MyLists userId={user.id} />
              </Suspense>
            ),
          },
          {
            id: "puanlamalar",
            label: "Puanlamalar",
            content: (
              <Suspense fallback={<Skeleton className="h-24 rounded-control" />}>
                <ProfileRatings userId={user.id} />
              </Suspense>
            ),
          },
          {
            id: "incelemeler",
            label: "İncelemeler",
            content: (
              <Suspense fallback={<Skeleton className="h-24 rounded-control" />}>
                <ProfileReviews userId={user.id} />
              </Suspense>
            ),
          },
          {
            id: "yorumlar",
            label: "Yorumlar",
            content: (
              <Suspense fallback={<Skeleton className="h-24 rounded-control" />}>
                <ProfileComments userId={user.id} />
              </Suspense>
            ),
          },
        ]}
      />
    </Page>
  );
}
