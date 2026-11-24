import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { currentSeason, GENRE_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ChevronRight, Plus } from "lucide-react";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { LatestEpisodesRail } from "@/components/anime/LatestEpisodesRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { DailyQuestCard } from "@/components/home/DailyQuestCard";
import { HomeHero } from "@/components/home/HomeHero";
import { MoodCollections } from "@/components/home/MoodCollections";
import { StreakCard } from "@/components/home/StreakCard";
import { TonightPicker } from "@/components/home/TonightPicker";
import { TopTenRail } from "@/components/home/TopTenRail";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import {
  listMostWatched,
  listNewest,
  listRecentEpisodes,
  listSeason,
  listSpotlight,
  listTopRated,
  listTrending,
} from "@/lib/catalog/catalog";
import { recommendForUser } from "@/lib/catalog/recommend";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { withTimeout } from "@/lib/core/with-timeout";
import { LIST_TIMEOUT_MS, safeList } from "@/lib/core/safe-data";
import { listTimeline } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";
import { listLibrary } from "@/lib/library/library";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/** Vitrin verisini en fazla bu kadar bekleriz; sonrasında ilk ziyaret görünümü açılır. */
const HERO_TIMEOUT_MS = 4_000;

/** Raflar kabuğun iç boşluğundan taşar: kartlar ekranın kenarından çıkar (mobilde çok daha güçlü). */
const RAIL_BLEED = "-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8";

const GENRE_STRIP = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Supernatural",
  "Mystery",
  "Sports",
  "Mecha",
] as const;

/**
 * Ana Sayfa — yayın servisi akışı.
 *
 * Mobil öncelikli sıra: tam ekran vitrin → tür şeridi → izlemeye devam →
 * sıralı keşif rafları. Bölüm başlıkları kısa ve kalın; açıklama satırı yok.
 * Hiçbir blok "kutu içinde kutu" değildir: raflar ekran kenarından taşar,
 * yalnızca gerçek yüzeyler (seçici, topluluk) kart olur.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());

  return (
    <div className="flex min-w-0 flex-col">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} viewerName={sessionUser?.username ?? null} />
      </Suspense>

      <GenreStrip />

      <div className="mt-5 flex min-w-0 flex-col gap-8 sm:mt-7 sm:gap-11">
        {sessionUser ? (
          <>
            <Suspense fallback={<RailSkeleton count={3} />}>
              <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>

            <Suspense fallback={<RailSkeleton count={5} />}>
              <TopTenSection viewer={viewer} />
            </Suspense>

            <Row title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
              <Suspense fallback={<RailSkeleton />}>
                <SeasonSection viewer={viewer} season={season} />
              </Suspense>
            </Row>

            <Row title="Senin için" href="/anime?sirala=score" actionLabel="Tümü">
              <Suspense fallback={<RailSkeleton />}>
                <ForYouSection viewer={viewer} userId={sessionUser.id} />
              </Suspense>
            </Row>

            <Suspense fallback={null}>
              <SavedForLaterSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>

            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
                <StreakCard userId={sessionUser.id} />
              </Suspense>
              <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
                <DailyQuestCard userId={sessionUser.id} />
              </Suspense>
            </div>
          </>
        ) : (
          <>
            <SignUpBand />

            <Suspense fallback={<RailSkeleton count={5} />}>
              <TopTenSection viewer={viewer} />
            </Suspense>

            <Row title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
              <Suspense fallback={<RailSkeleton />}>
                <SeasonSection viewer={viewer} season={season} />
              </Suspense>
            </Row>

            <Row title="Topluluğun favorileri" href="/anime?sirala=score" actionLabel="Tümü">
              <Suspense fallback={<RailSkeleton />}>
                <ForYouSection viewer={viewer} userId={null} />
              </Suspense>
            </Row>
          </>
        )}

        <Row title="Bu akşam ne izlesem?">
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <TonightSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="En çok izleyenler" href="/anime" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton count={6} />}>
            <MostWatchedSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="En yüksek puanlı" href="/anime?sirala=score" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton count={6} />}>
            <TopRatedSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="Son eklenen bölümler">
          <Suspense fallback={<RailSkeleton count={4} />}>
            <RecentEpisodesSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="Yeni eklenenler" href="/anime?sirala=newest" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton />}>
            <NewestSection viewer={viewer} />
          </Suspense>
        </Row>

        <section aria-label="Ruh haline göre" className="flex flex-col gap-3">
          <h2 className="text-[1.05rem] font-bold tracking-[-0.03em] sm:text-[1.35rem]">
            Ruh haline göre
          </h2>
          <MoodCollections />
        </section>

        <Row title="Topluluk" href="/topluluk" actionLabel="Akışa git">
          <Suspense fallback={<RailSkeleton count={3} />}>
            <CommunitySection viewerId={sessionUser?.id ?? null} />
          </Suspense>
        </Row>
      </div>
    </div>
  );
}

/** Raf başlığı: kalın tek satır + sağda ok. Açıklama yok, kutu yok. */
function Row({
  title,
  href,
  actionLabel = "Tümü",
  children,
}: {
  title: string;
  href?: string;
  actionLabel?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2.5">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.05rem] font-bold tracking-[-0.03em] sm:text-[1.35rem]">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="press -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1 text-[0.78rem] font-semibold text-muted-foreground transition-colors hover:text-foreground sm:text-[0.85rem]"
          >
            {actionLabel}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </header>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Vitrinin hemen altındaki tür şeridi: tek satır, yatay kayar, 44 px hedef. */
function GenreStrip() {
  return (
    <nav aria-label="Türler" className={`rail mt-3 gap-2 pb-0.5 ${RAIL_BLEED}`}>
      {GENRE_STRIP.map((genre) => (
        <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
          {GENRE_LABELS[genre] ?? genre}
        </Link>
      ))}
    </nav>
  );
}

/** Misafir için akışın ortasında tek satırlık katılım bandı. */
function SignUpBand() {
  return (
    <section
      aria-label="Ücretsiz hesap"
      className="relative isolate overflow-hidden rounded-xl bg-[#0b0c10] px-4 py-5 text-white ring-1 ring-white/10 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-6"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(90% 140% at 90% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.3), transparent 62%)",
        }}
      />
      <div className="min-w-0">
        <p className="text-[0.66rem] font-semibold uppercase tracking-[0.22em] text-white/55">
          SerialAnime
        </p>
        <p className="mt-1 text-[1.15rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.4rem]">
          Kaldığın yerden devam etmek için hesap aç
        </p>
        <p className="mt-1 text-[0.84rem] leading-relaxed text-white/65">
          İzleme geçmişin, listelerin ve puanların cihazlar arasında seninle gelir.
        </p>
      </div>
      <div className="mt-4 flex shrink-0 items-center gap-2 sm:mt-0">
        <Link
          href="/kayit"
          className="press inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-[0.9rem] font-bold text-black hover:bg-white/85 sm:flex-none"
        >
          <Plus className="size-4" aria-hidden="true" />
          Ücretsiz katıl
        </Link>
        <Link
          href="/giris"
          className="press inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-4 text-[0.9rem] font-semibold text-white backdrop-blur-sm hover:bg-white/20 sm:flex-none"
        >
          Giriş yap
        </Link>
      </div>
    </section>
  );
}

function HeroSkeleton() {
  return (
    <div role="status" aria-busy="true" className="-mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] sm:-mx-6 lg:-mx-8">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-[82svh] max-h-[44rem] min-h-[30rem] w-full rounded-none" />
    </div>
  );
}

async function HeroSection({
  viewer,
  viewerName,
}: {
  viewer: ContentViewer | null;
  viewerName: string | null;
}) {
  // Vitrin, sayfanın ilk izlenimi: sorgu askıda kalırsa sonsuz iskelet yerine tasarlanmış
  // ilk ziyaret vitrini gösterilir (4 sn).
  const [spotlightItems, seasonalItems] = await Promise.all([
    withTimeout(listSpotlight(viewer, 3), HERO_TIMEOUT_MS),
    withTimeout(listSeason(viewer, currentSeason(new Date()), 3), HERO_TIMEOUT_MS),
  ]);
  const items =
    spotlightItems && spotlightItems.length > 0
      ? spotlightItems
      : seasonalItems
        ? seasonalItems.map((item) => ({
            ...item,
            bannerUrl: null,
            synopsis: null,
            genres: [],
            status: null,
            durationMin: null,
          }))
        : [];
  return <HomeHero items={items} viewerName={viewerName} />;
}

async function ForYouSection({
  viewer,
  userId,
}: {
  viewer: ContentViewer | null;
  userId: string | null;
}) {
  const items = await safeList(recommendForUser(viewer, userId, 14));
  return (
    <AnimeRail
      title="Öneriler"
      header={false}
      items={items.map((item) => item.anime)}
      emptyText="Öneri hazırlanamadı; biraz sonra tekrar bak."
      railClassName={RAIL_BLEED}
    />
  );
}

async function ContinueWatchingSection({
  viewer,
  userId,
}: {
  viewer: ContentViewer | null;
  userId: string;
}) {
  const items = await safeList(listContinueWatching(viewer, userId, 10));
  return <ContinueWatchingRail items={items} />;
}

/** "Bu akşam ne izlesem?": en yüksek puanlı havuzdan rastgele öneri. */
async function TonightSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTopRated(viewer, 24));
  return <TonightPicker items={items} />;
}

async function TopTenSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTrending(viewer, 10));
  return <TopTenRail items={items} />;
}

/** "Sonra izleyeceğim" rafı: yalnızca doluysa çizilir, boşken sayfayı şişirmez. */
async function SavedForLaterSection({
  viewer,
  userId,
}: {
  viewer: ContentViewer | null;
  userId: string;
}) {
  const items = await safeList(listLibrary(userId, viewer, "planned", 12));
  if (items.length === 0) return null;
  return (
    <Row title="Sonra izleyeceklerim" href="/listelerim?durum=planned">
      <AnimeRail
        title="Sonra izleyeceklerim"
        header={false}
        items={items}
        emptyText="Listene bir şeyler ekle; bu raf kendiliğinden dolar."
        railClassName={RAIL_BLEED}
      />
    </Row>
  );
}

async function SeasonSection({
  viewer,
  season,
}: {
  viewer: ContentViewer | null;
  season: ReturnType<typeof currentSeason>;
}) {
  const items = await safeList(listSeason(viewer, season, 12));
  return (
    <AnimeRail
      title="Bu sezon"
      header={false}
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
      railClassName={RAIL_BLEED}
    />
  );
}

async function MostWatchedSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listMostWatched(viewer, 12));
  return (
    <AnimeRail
      title="En çok izleyenler"
      header={false}
      items={items}
      emptyText="İzleme listeleri doldukça bu raf kendiliğinden oluşur."
      railClassName={RAIL_BLEED}
    />
  );
}

async function TopRatedSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTopRated(viewer, 12));
  return (
    <AnimeRail
      title="En yüksek puanlı"
      header={false}
      items={items}
      emptyText="Henüz yeterli puan toplanan yapım yok."
      railClassName={RAIL_BLEED}
    />
  );
}

async function RecentEpisodesSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listRecentEpisodes(viewer, 12));
  return <LatestEpisodesRail items={items} />;
}

async function NewestSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listNewest(viewer, 10));
  return (
    <AnimeRail
      title="Son eklenenler"
      header={false}
      items={items}
      emptyText="Kataloğa henüz yeni kayıt eklenmedi."
      railClassName={RAIL_BLEED}
    />
  );
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page =
    (await withTimeout(listTimeline({ viewerId, limit: 3 }), LIST_TIMEOUT_MS)) ?? {
      posts: [],
      nextCursor: null,
    };
  return <CommunityHighlights posts={page.posts} header={false} />;
}
