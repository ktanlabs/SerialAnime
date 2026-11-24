import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { currentSeason, GENRE_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowUpRight } from "lucide-react";
import { AnimePreviewProvider } from "@/components/anime/AnimePreviewProvider";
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
import { Reveal } from "@/components/motion/Reveal";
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

/** Raflar kabuğun iç boşluğundan taşar: kartlar ekranın kenarından çıkar. */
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
 * Ana Sayfa — akış servisi vitrini.
 *
 * Ritim: vitrin (afiş + künye) → tür şeridi → izlemeye devam → numaralı keşif
 * rafları → seçiciler → topluluk. Her blok aynı dili konuşur: kapsül eylem,
 * geniş yarıçaplı yüzey, ince çizgi ayırıcı. Degrade yok; vurgu tek renk.
 *
 * Afiş kartları ana sayfada alt önizlemeyi açar (`AnimePreviewProvider`); detay
 * sayfasına gitmek için önizlemedeki bağlantı ya da yukarı kaydırma kullanılır.
 * Başlıklar kısa: bölüm etiketleri ikinci bir açıklama satırı eklemez.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());
  const seasonLabel = `${season.year} ${
    season.season === "WINTER"
      ? "Kış"
      : season.season === "SPRING"
        ? "İlkbahar"
        : season.season === "SUMMER"
          ? "Yaz"
          : "Sonbahar"
  }`;

  return (
    <AnimePreviewProvider>
      <div className="flex min-w-0 flex-col">
        <Suspense fallback={<HeroSkeleton />}>
          <HeroSection viewer={viewer} viewerName={sessionUser?.username ?? null} />
        </Suspense>

        <GenreStrip />

        <div className="mt-8 flex min-w-0 flex-col gap-9 sm:mt-10 sm:gap-13">
          {sessionUser ? (
            <Suspense fallback={<RailSkeleton count={2} />}>
              <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>
          ) : (
            <SignUpBand />
          )}

          <Suspense fallback={<RailSkeleton count={5} />}>
            <Reveal>
              <TopTenSection viewer={viewer} />
            </Reveal>
          </Suspense>

          <Row title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
            <Suspense fallback={<RailSkeleton />}>
              <SeasonSection viewer={viewer} season={season} seasonLabel={seasonLabel} />
            </Suspense>
          </Row>

          <Row title="Bu akşam ne izlesem?">
            <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
              <TonightSection viewer={viewer} />
            </Suspense>
          </Row>

          {sessionUser ? (
            <>
              <Row title="Senin için" href="/anime?sirala=score">
                <Suspense fallback={<RailSkeleton />}>
                  <ForYouSection viewer={viewer} userId={sessionUser.id} />
                </Suspense>
              </Row>

              <Suspense fallback={null}>
                <SavedForLaterSection viewer={viewer} userId={sessionUser.id} />
              </Suspense>

              <Reveal>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
                    <StreakCard userId={sessionUser.id} />
                  </Suspense>
                  <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
                    <DailyQuestCard userId={sessionUser.id} />
                  </Suspense>
                </div>
              </Reveal>
            </>
          ) : null}

          <Row title="En çok izleyenler" href="/anime">
            <Suspense fallback={<RailSkeleton count={6} />}>
              <MostWatchedSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="En yüksek puanlı" href="/anime?sirala=score">
            <Suspense fallback={<RailSkeleton count={6} />}>
              <TopRatedSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Son eklenen bölümler">
            <Suspense fallback={<RailSkeleton count={4} />}>
              <RecentEpisodesSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Kataloğa yeni" href="/anime?sirala=newest">
            <Suspense fallback={<RailSkeleton />}>
              <NewestSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Moduna göre">
            <MoodCollections />
          </Row>

          <Row title="Topluluk" href="/topluluk" actionLabel="Akışa git">
            <Suspense fallback={<RailSkeleton count={3} />}>
              <CommunitySection viewerId={sessionUser?.id ?? null} />
            </Suspense>
          </Row>
        </div>
      </div>
    </AnimePreviewProvider>
  );
}

/** Raf başlığı: kısa başlık, sağda isteğe bağlı kapsül bağlantı. */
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
    <Reveal>
      <section aria-label={title} className="flex min-w-0 flex-col gap-3">
        <header className="flex items-center justify-between gap-4">
          <h2 className="text-[1.2rem] font-black tracking-[-0.035em] sm:text-[1.45rem]">{title}</h2>
          {href ? (
            <Link href={href} className="pill-link">
              {actionLabel}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </header>
        <div className="min-w-0">{children}</div>
      </section>
    </Reveal>
  );
}

/** Vitrinin altındaki tür şeridi: tek satır, yatay kayar, 44 px hedef. */
function GenreStrip() {
  return (
    <nav aria-label="Türler" className={`rail mt-5 gap-2 pb-1 sm:mt-7 ${RAIL_BLEED}`}>
      {GENRE_STRIP.map((genre) => (
        <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
          {GENRE_LABELS[genre] ?? genre}
        </Link>
      ))}
    </nav>
  );
}

/** Misafir için akışın başında tek yüzeylik katılım bandı (degrade yok). */
function SignUpBand() {
  return (
    <Reveal>
      <section
        aria-label="Ücretsiz hesap"
        className="rounded-3xl bg-card px-5 py-6 ring-1 ring-foreground/10 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-7 sm:py-7"
      >
        <div className="min-w-0">
          <p className="kicker">SerialAnime hesabı</p>
          <p className="mt-2.5 text-[1.3rem] font-black leading-tight tracking-[-0.035em] sm:text-[1.6rem]">
            Kaldığın yerden devam et.
          </p>
          <p className="mt-1.5 max-w-[48ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            İzleme geçmişin, listelerin ve puanların cihazlar arasında seninle gelir.
          </p>
        </div>
        <div className="mt-5 flex shrink-0 items-center gap-2 sm:mt-0">
          <Link href="/kayit" className="cta-primary flex-1 sm:flex-none">
            Ücretsiz katıl
          </Link>
          <Link href="/giris" className="cta-secondary flex-1 sm:flex-none">
            Giriş yap
          </Link>
        </div>
      </section>
    </Reveal>
  );
}

function HeroSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="-mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] sm:-mx-6 lg:-mx-8"
    >
      <span className="sr-only">Vitrin yükleniyor…</span>
      <div className="mx-auto w-full max-w-[84rem] px-4 pb-7 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+1.25rem)] sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:items-center lg:gap-12">
          <div className="order-2 flex flex-col gap-3 lg:order-1">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full max-w-md" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-16 w-full max-w-lg" />
            <Skeleton className="mt-3 h-13 w-40 rounded-full" />
          </div>
          <Skeleton className="order-1 aspect-[16/10] w-full rounded-[1.75rem] sm:aspect-[16/9] lg:order-2 lg:aspect-[4/3]" />
        </div>
      </div>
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
  userId: string;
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
  seasonLabel,
}: {
  viewer: ContentViewer | null;
  season: ReturnType<typeof currentSeason>;
  seasonLabel: string;
}) {
  const items = await safeList(listSeason(viewer, season, 12));
  return (
    <AnimeRail
      title={`${seasonLabel} sezonu`}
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
      title="Yeni gelenler"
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
