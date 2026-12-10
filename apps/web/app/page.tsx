import Link from "next/link";
import { Suspense, cache, type ReactNode } from "react";
import { currentSeason, GENRE_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowUpRight } from "lucide-react";
import { AnimePreviewProvider } from "@/components/anime/AnimePreviewProvider";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { LatestEpisodesRail } from "@/components/anime/LatestEpisodesRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { DailyQuestCard } from "@/components/home/DailyQuestCard";
import { GenreShelf } from "@/components/home/GenreShelf";
import { HomeHero } from "@/components/home/HomeHero";
import { StreakCard } from "@/components/home/StreakCard";
import { TonightPicker } from "@/components/home/TonightPicker";
import { TopTenRail } from "@/components/home/TopTenRail";
import { Reveal } from "@/components/motion/Reveal";
import { SectionBlock } from "@/components/ui/kit";
import { buttonVariants } from "@/components/ui/button";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import {
  listGenreShelves,
  listMostWatched,
  listNewest,
  listRecentEpisodes,
  listSeason,
  listSpotlight,
  listTopRated,
  listTrending,
} from "@/lib/catalog/catalog";
import { getTitleArtwork } from "@/lib/tmdb/artwork";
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

/**
 * Sezon listesi istek başına tekilleştirilir: vitrin ile "Bu sezon" rafı aynı 12 kaydı okur,
 * ikinci sorgu çalışmaz. Anahtar izleyici ve sezon nesnesi; ikisi de sayfa boyunca aynı referans.
 */
const homeSeasonItems = cache((viewer: ContentViewer | null, season: ReturnType<typeof currentSeason>) =>
  listSeason(viewer, season, 12),
);

/** Raflar sayfa kolonunun iç boşluğundan taşar: kartlar ekranın kenarından çıkar. */
const RAIL_BLEED = "-mx-(--page-gutter) px-(--page-gutter)";

const GENRE_STRIP = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Romance",
  "Sci-Fi",
  "Mystery",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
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
      <div className="page-frame flex min-w-0 flex-col">
        <Suspense fallback={<HeroSkeleton />}>
          <HeroSection viewer={viewer} viewerName={sessionUser?.username ?? null} season={season} />
        </Suspense>

        <GenreStrip />

        <div className="mt-5 flex min-w-0 flex-col gap-7 sm:mt-8 sm:gap-11">
          {sessionUser ? (
            <Suspense fallback={<RailSkeleton count={2} />}>
              <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>
          ) : (
            <SignUpBand />
          )}

          {/* Mobil öncelik: karar yardımcısı, uzun raflardan önce gelir. */}
          <Row title="Bu akşam ne izlesem?">
            <Suspense fallback={<Skeleton className="h-40 w-full rounded-surface" />}>
              <TonightSection viewer={viewer} />
            </Suspense>
          </Row>

          <Suspense fallback={<RailSkeleton count={5} />}>
            <TopTenSection viewer={viewer} />
          </Suspense>

          <Row title="Şu anda popüler" hint="Trend sıralaması" href="/anime">
            <Suspense fallback={<RailSkeleton />}>
              <TrendingSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
            <Suspense fallback={<RailSkeleton />}>
              <SeasonSection viewer={viewer} season={season} seasonLabel={seasonLabel} />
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
                  <Suspense fallback={<Skeleton className="h-40 w-full rounded-surface" />}>
                    <StreakCard userId={sessionUser.id} />
                  </Suspense>
                  <Suspense fallback={<Skeleton className="h-40 w-full rounded-surface" />}>
                    <DailyQuestCard userId={sessionUser.id} />
                  </Suspense>
                </div>
              </Reveal>
            </>
          ) : null}

          <Row title="Yeni eklenenler" hint="Kataloğa son girenler" href="/anime?sirala=newest" actionLabel="Tümü">
            <Suspense fallback={<RailSkeleton />}>
              <NewestSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="En yüksek puanlı" hint="AniList puanı" href="/anime?sirala=score">
            <Suspense fallback={<RailSkeleton />}>
              <TopRatedSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Son eklenen bölümler">
            <Suspense fallback={<RailSkeleton count={4} />}>
              <RecentEpisodesSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Türlere göre keşfet" hint="Katalogdaki dağılım" href="/anime">
            <Suspense fallback={<GenreShelfSkeleton />}>
              <GenresSection viewer={viewer} />
            </Suspense>
          </Row>

          <Row title="Topluluk" href="/topluluk" actionLabel="Akış">
            <Suspense fallback={<RailSkeleton count={3} />}>
              <CommunitySection viewerId={sessionUser?.id ?? null} />
            </Suspense>
          </Row>
        </div>
      </div>
    </AnimePreviewProvider>
  );
}

/**
 * Raf başlığı — tek kaynak: `SectionBlock`.
 *
 * Ana sayfada yalnızca başlık, isteğe bağlı açıklama ve "tümü" bağlantısı kurulur;
 * ritim, tipografi ve kaydırmayla açılış davranışı diğer sayfalarla aynıdır.
 */
function Row({
  title,
  hint,
  href,
  actionLabel = "Tümü",
  children,
}: {
  title: string;
  hint?: string;
  href?: string;
  actionLabel?: string;
  children: ReactNode;
}) {
  return (
    <SectionBlock
      title={title}
      hint={hint}
      action={
        href ? (
          <Link href={href} className="chip">
            {actionLabel}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null
      }
    >
      {children}
    </SectionBlock>
  );
}

/** Tür kutularının iskeleti: gerçek kutularla aynı ızgara, böylece kayma olmaz. */
function GenreShelfSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
      {Array.from({ length: 10 }, (_, index) => (
        <Skeleton key={index} className="h-[6.75rem] w-full rounded-[1.15rem] sm:h-[7.75rem]" />
      ))}
    </div>
  );
}

/** Vitrinin altındaki tür şeridi: tek satır, yatay kayar, 44 px hedef. */
function GenreStrip() {
  return (
    <nav aria-label="Türler" className={`rail mt-3 gap-1.5 pb-1 sm:mt-6 ${RAIL_BLEED}`}>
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
        className="rounded-surface border bg-card px-5 py-6 shadow-surface sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-7 sm:py-7"
      >
        <div className="min-w-0">
          <p className="kicker normal-case">SerialAnime hesabı</p>
                      <p className="mt-2.5 font-secondary text-2xl font-bold leading-tight tracking-[-0.035em] sm:text-[1.75rem]">
            Kaldığın yerden devam et.
          </p>
          <p className="mt-1.5 max-w-[48ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            İzleme geçmişin, listelerin ve puanların cihazlar arasında seninle gelir.
          </p>
        </div>
        <div className="mt-5 flex shrink-0 items-center gap-2 sm:mt-0">
          <Link href="/kayit" className={buttonVariants({ variant: "default", size: "lg", className: "flex-1 sm:flex-none" })}>
            Ücretsiz katıl
          </Link>
          <Link href="/giris" className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1 sm:flex-none" })}>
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
      className="relative"
    >
      <span className="sr-only">Vitrin yükleniyor…</span>
      <div className="mx-auto w-full pb-5 pt-5 sm:pb-7 sm:pt-6">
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
  season,
}: {
  viewer: ContentViewer | null;
  viewerName: string | null;
  season: ReturnType<typeof currentSeason>;
}) {
  // Vitrin, sayfanın ilk izlenimi: sorgu askıda kalırsa sonsuz iskelet yerine tasarlanmış
  // ilk ziyaret vitrini gösterilir (4 sn). Yedek sezon listesi, aşağıdaki rafla aynı
  // önbellekli okumadan gelir; vitrin için ilk üç kayıt yeter.
  const [spotlightItems, seasonalPool] = await Promise.all([
    withTimeout(listSpotlight(viewer, 3), HERO_TIMEOUT_MS),
    withTimeout(homeSeasonItems(viewer, season), HERO_TIMEOUT_MS),
  ]);
  const seasonalItems = seasonalPool?.slice(0, 3) ?? null;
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
  // Vitrinde başlık yazıyla değil yapımın logosuyla gösterilir (TMDB).
  const logos: Record<number, string | null> = {};
  await Promise.all(
    items.slice(0, 3).map(async (item) => {
      const artwork = await getTitleArtwork({
        title: item.title,
        year: item.seasonYear,
      }).catch(() => null);
      logos[item.id] = artwork?.logoUrl ?? null;
    }),
  );

  return <HomeHero items={items} logos={logos} viewerName={viewerName} />;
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
  // Sıra gerçek izleyici sayısından gelir: "ilk on" popülerlik tahmini değil, kayıt sayısıdır.
  const items = await safeList(listMostWatched(viewer, 10));
  return <TopTenRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTrending(viewer, 14));
  return (
    <AnimeRail
      title="Şu anda popüler"
      header={false}
      items={items}
      emptyText="Trend listesi henüz oluşmadı; katalog doldukça burada görünür."
      railClassName={RAIL_BLEED}
    />
  );
}

async function NewestSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listNewest(viewer, 14));
  return (
    <AnimeRail
      title="Yeni eklenenler"
      header={false}
      items={items}
      emptyText="Kataloğa henüz yapım eklenmedi."
      railClassName={RAIL_BLEED}
    />
  );
}

async function TopRatedSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTopRated(viewer, 14));
  return (
    <AnimeRail
      title="En yüksek puanlı"
      header={false}
      items={items}
      emptyText="Puanlanmış yapım yok; oylar geldikçe bu raf dolar."
      railClassName={RAIL_BLEED}
    />
  );
}

async function GenresSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listGenreShelves(viewer, 10));
  return <GenreShelf items={items} />;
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
  const items = await safeList(homeSeasonItems(viewer, season));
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

async function RecentEpisodesSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listRecentEpisodes(viewer, 12));
  return <LatestEpisodesRail items={items} />;
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page =
    (await withTimeout(listTimeline({ viewerId, limit: 3 }), LIST_TIMEOUT_MS)) ?? {
      posts: [],
      nextCursor: null,
    };
  return <CommunityHighlights posts={page.posts} header={false} />;
}
