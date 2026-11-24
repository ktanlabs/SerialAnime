import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { currentSeason, GENRE_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowUpRight, Sparkles } from "lucide-react";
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
 * Mobil öncelikli ritim: tam ekran vitrin → tür kapsülleri → izlemeye devam →
 * numaralı keşif rafları → seçiciler → topluluk. Her blok aynı dili konuşur:
 * kapsül eylem, geniş yarıçaplı yüzey, ince gradyan vurgu. Kart içinde kart yok;
 * raflar ekranın kenarından taşar.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());
  const seasonLabel = `${season.year} ${season.season === "WINTER" ? "Kış" : season.season === "SPRING" ? "İlkbahar" : season.season === "SUMMER" ? "Yaz" : "Sonbahar"}`;

  return (
    <div className="flex min-w-0 flex-col">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} viewerName={sessionUser?.username ?? null} />
      </Suspense>

      <GenreStrip />

      <div className="mt-8 flex min-w-0 flex-col gap-11 sm:mt-11 sm:gap-16">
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

        <Row eyebrow={seasonLabel} title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
          <Suspense fallback={<RailSkeleton />}>
            <SeasonSection viewer={viewer} season={season} />
          </Suspense>
        </Row>

        <Row eyebrow="Karar veremediysen" title="Bu akşam ne izlesem?">
          <Suspense fallback={<Skeleton className="h-44 w-full rounded-2xl" />}>
            <TonightSection viewer={viewer} />
          </Suspense>
        </Row>

        {sessionUser ? (
          <>
            <Row eyebrow="Zevkine göre" title="Senin için" href="/anime?sirala=score" actionLabel="Tümü">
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
        ) : (
          <Row
            eyebrow="Topluluğun seçkisi"
            title="En çok sevilenler"
            href="/anime?sirala=score"
            actionLabel="Tümü"
          >
            <Suspense fallback={<RailSkeleton />}>
              <ForYouSection viewer={viewer} userId={null} />
            </Suspense>
          </Row>
        )}

        <Row eyebrow="Yoğun ilgi" title="En çok izleyenler" href="/anime" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton count={6} />}>
            <MostWatchedSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row eyebrow="Puan sıralaması" title="En yüksek puanlı" href="/anime?sirala=score" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton count={6} />}>
            <TopRatedSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row eyebrow="Taze bölümler" title="Son eklenenler">
          <Suspense fallback={<RailSkeleton count={4} />}>
            <RecentEpisodesSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row eyebrow="Kataloğa yeni" title="Yeni gelenler" href="/anime?sirala=newest" actionLabel="Tümü">
          <Suspense fallback={<RailSkeleton />}>
            <NewestSection viewer={viewer} />
          </Suspense>
        </Row>

        <Reveal>
          <section aria-label="Ruh haline göre" className="flex flex-col gap-4">
            <header className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="kicker mb-1.5">Moduna göre</p>
                <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">
                  Ne izlemek istiyorsun?
                </h2>
              </div>
            </header>
            <MoodCollections />
          </section>
        </Reveal>

        <Row eyebrow="Birlikte izlemek daha iyi" title="Topluluk" href="/topluluk" actionLabel="Akışa git">
          <Suspense fallback={<RailSkeleton count={3} />}>
            <CommunitySection viewerId={sessionUser?.id ?? null} />
          </Suspense>
        </Row>
      </div>
    </div>
  );
}

/** Raf başlığı: etiket, kalın başlık, sağda kapsül bağlantı. */
function Row({
  eyebrow,
  title,
  href,
  actionLabel = "Tümü",
  children,
}: {
  eyebrow?: string;
  title: string;
  href?: string;
  actionLabel?: string;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <section aria-label={title} className="flex min-w-0 flex-col gap-3.5">
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow ? <p className="kicker mb-1.5">{eyebrow}</p> : null}
            <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">{title}</h2>
          </div>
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

/** Misafir için akışın başında tek yüzeylik katılım bandı. */
function SignUpBand() {
  return (
    <Reveal>
      <section
        aria-label="Ücretsiz hesap"
        className="relative isolate overflow-hidden rounded-3xl bg-card px-5 py-6 ring-1 ring-foreground/10 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8 sm:py-8"
      >
        <span
          aria-hidden="true"
          className="glow-drift pointer-events-none absolute -bottom-24 -right-16 -z-10 size-64 rounded-full opacity-25 blur-3xl"
          style={{ backgroundImage: "var(--aurora)" }}
        />
        <div className="min-w-0">
          <p className="kicker">SerialAnime hesabı</p>
          <p className="mt-2 text-[1.35rem] font-black leading-tight tracking-[-0.035em] sm:text-[1.7rem]">
            Kaldığın yerden devam et.
          </p>
          <p className="mt-1.5 max-w-md text-[0.88rem] leading-relaxed text-muted-foreground">
            İzleme geçmişin, listelerin ve puanların cihazlar arasında seninle gelir.
          </p>
        </div>
        <div className="mt-5 flex shrink-0 items-center gap-2 sm:mt-0">
          <Link href="/kayit" className="cta-primary flex-1 sm:flex-none">
            <Sparkles className="size-4" aria-hidden="true" />
            Ücretsiz katıl
          </Link>
          <Link
            href="/giris"
            className="press inline-flex h-[3.25rem] flex-1 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 px-5 text-[0.9rem] font-bold hover:bg-foreground/10 sm:flex-none"
          >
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
      <Skeleton className="h-[88svh] max-h-[46rem] min-h-[36rem] w-full rounded-none" />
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
