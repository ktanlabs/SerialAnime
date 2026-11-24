import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { currentSeason, GENRE_LABELS, SEASON_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Compass,
  ListVideo,
  MessagesSquare,
} from "lucide-react";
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
import { SectionBlock } from "@/components/ui/kit";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";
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

const FEATURED_GENRES = [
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

/** Vitrin verisini en fazla bu kadar bekleriz; sonrasında ilk ziyaret görünümü açılır. */
const HERO_TIMEOUT_MS = 4_000;

/**
 * Ana Sayfa — üç perde.
 *
 * 1. Gün: vitrin → gün şeridi (tarih, sezon, dört hedef) → kişisel blok.
 *    Girişliyse izlemeye devam + seri/görev şeridi + "sonra izleyeceklerim";
 *    misafirse üç adımlık giriş.
 * 2. Seçim: "Bu akşam" seçicisi ve topluluğun ilk onu. İkisi de tek karar verir.
 * 3. Katalog: eşleştirilmiş raflar (sezon/senin için, izleyenler/puanlı) ve
 *    tam genişlikteki bölüm akışı; kapanışta keşif ve topluluk.
 *
 * Kompozisyon kuralı: aynı başlık iki kez yazılmaz (raflar `header={false}`),
 * raflar masaüstünde iki sütuna yayılır, mobilde tek kolon akar.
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

      <DayLedger season={season} />

      <div className="mt-6 flex min-w-0 flex-col gap-8 sm:mt-9 sm:gap-12">
        {/* Perde 1 — bugün ve sen. */}
        {sessionUser ? (
          <>
            <Suspense fallback={<RailSkeleton />}>
              <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>
            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
                <StreakCard userId={sessionUser.id} />
              </Suspense>
              <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
                <DailyQuestCard userId={sessionUser.id} />
              </Suspense>
            </div>
            <Suspense fallback={null}>
              <SavedForLaterSection viewer={viewer} userId={sessionUser.id} />
            </Suspense>
          </>
        ) : (
          <StartHere />
        )}

        {/* Perde 2 — tek karar. */}
        <SectionBlock title="Bu akşam" hint="Kararsızsan tek dokunuş">
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
            <TonightSection viewer={viewer} />
          </Suspense>
        </SectionBlock>

        <Suspense fallback={<RailSkeleton count={5} />}>
          <TopTenSection viewer={viewer} />
        </Suspense>

        {/* Perde 3 — katalog. */}
        <RailSpread>
          <SectionBlock
            title="Bu sezon"
            hint={`${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
            action={
              <RailLink href={`/anime?sezon=${season.season}&yil=${season.year}`} label="Tümünü gör" />
            }
          >
            <Suspense fallback={<RailSkeleton />}>
              <SeasonSection viewer={viewer} season={season} />
            </Suspense>
          </SectionBlock>

          <SectionBlock
            title="Senin için"
            hint={sessionUser ? "İzlediklerine göre seçildi" : "Topluluğun favorileri"}
            action={<RailLink href="/anime?sirala=score" label="Tümünü gör" />}
          >
            <Suspense fallback={<RailSkeleton />}>
              <ForYouSection viewer={viewer} userId={sessionUser?.id ?? null} />
            </Suspense>
          </SectionBlock>
        </RailSpread>

        <RailSpread>
          <SectionBlock
            title="En çok izleyenler"
            hint="Topluluğun kütüphanesinden"
            action={<RailLink href="/anime" label="Tümü" />}
          >
            <Suspense fallback={<RailSkeleton count={6} />}>
              <MostWatchedSection viewer={viewer} />
            </Suspense>
          </SectionBlock>

          <SectionBlock
            title="En yüksek puanlı"
            hint="Puanı 7.0 ve üzeri"
            action={<RailLink href="/anime?sirala=score" label="Tümü" />}
          >
            <Suspense fallback={<RailSkeleton count={6} />}>
              <TopRatedSection viewer={viewer} />
            </Suspense>
          </SectionBlock>
        </RailSpread>

        <SectionBlock title="Son eklenen bölümler" hint="Yayın takviminden">
          <Suspense fallback={<RailSkeleton count={4} />}>
            <RecentEpisodesSection viewer={viewer} />
          </Suspense>
        </SectionBlock>

        <SectionBlock
          title="Yeni eklenenler"
          hint="Katalogdaki son kayıtlar"
          action={<RailLink href="/anime?sirala=newest" label="Tümü" />}
        >
          <Suspense fallback={<RailSkeleton />}>
            <NewestSection viewer={viewer} />
          </Suspense>
        </SectionBlock>

        {/* Kapanış — keşif ve topluluk. */}
        <SectionBlock title="Keşfet" hint="Ruh haline ya da türe göre">
          <div className="flex flex-col gap-5">
            <MoodCollections />
            <div className="flex flex-col gap-2.5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Türden başla
              </p>
              <GenreStrip />
            </div>
          </div>
        </SectionBlock>

        <SectionBlock
          title="Topluluk"
          hint="Son gönderiler"
          action={<RailLink href="/topluluk" label="Akışa git" />}
        >
          <Suspense fallback={<RailSkeleton count={3} />}>
            <CommunitySection viewerId={sessionUser?.id ?? null} />
          </Suspense>
        </SectionBlock>
      </div>
    </div>
  );
}

const QUICK_LINKS = [
  { href: "/anime", label: "Katalog", icon: Compass },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo },
] as const;

/** Masaüstünde iki raf yan yana; mobilde tek kolon. */
function RailSpread({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-x-8">{children}</div>;
}

/** Bölüm başlığındaki tek satırlık bağlantı: raflar kendi başlığını çizmediği için
 * "tümünü gör" burada durur. */
function RailLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="press -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1.5 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:text-foreground sm:text-[0.85rem]"
    >
      {label}
      <ChevronRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

const LEDGER_DATE = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Istanbul",
});

/**
 * Gün şeridi — vitrinin hemen altında ince bir kayıt satırı.
 *
 * Solda bugünün tarihi ve sezon; sağda en sık gidilen dört yer. Eskiden ilk ekranda
 * dört kutuluk bir menü ızgarası vardı; kutu kalabalığı vitrinin altında ikinci bir
 * "başlık" gibi duruyordu. Şerit hem yer kazandırır hem sayfayı böler.
 */
function DayLedger({ season }: { season: ReturnType<typeof currentSeason> }) {
  return (
    <section
      aria-label="Gün şeridi"
      className="flex flex-col gap-1.5 border-b border-border/70 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[0.72rem]">
        <time className="font-semibold uppercase tracking-[0.14em] text-muted-foreground" dateTime={new Date().toISOString()}>
          {LEDGER_DATE.format(new Date())}
        </time>
        <span aria-hidden="true" className="text-muted-foreground/50">
          ·
        </span>
        <span className="font-medium text-foreground">
          {SEASON_LABELS[season.season] ?? ""} {season.year} sezonu
        </span>
      </p>

      <nav
        aria-label="Hızlı erişim"
        className="rail -mx-4 gap-1 px-4 sm:mx-0 sm:gap-2 sm:px-0"
      >
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-10 sm:px-2.5"
          >
            <link.icon className="size-3.5 shrink-0" aria-hidden="true" />
            {link.label}
          </Link>
        ))}
      </nav>
    </section>
  );
}

function HeroSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-[26rem] w-full sm:h-[30rem]" />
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
  const items = await safeList(recommendForUser(viewer, userId, 12));
  return (
    <AnimeRail
      title="Öneriler"
      header={false}
      items={items.map((item) => item.anime)}
      emptyText="Öneri hazırlanamadı; biraz sonra tekrar bak."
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
    <SectionBlock
      title="Sonra izleyeceklerim"
      hint="Listenden, hazır bekliyor"
      action={<RailLink href="/listelerim?durum=planned" label="Tümü" />}
    >
      <AnimeRail
        title="Sonra izleyeceklerim"
        header={false}
        items={items}
        emptyText="Listene bir şeyler ekle; bu raf kendiliğinden dolar."
      />
    </SectionBlock>
  );
}

async function SeasonSection({
  viewer,
  season,
}: {
  viewer: ContentViewer | null;
  season: ReturnType<typeof currentSeason>;
}) {
  const items = await safeList(listSeason(viewer, season, 10));
  return (
    <AnimeRail
      title="Bu sezon"
      header={false}
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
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

/* ---------------------------------------------------------------------------
   Yeni ziyaretçi: hesap açmadan da ne yapacağı belli.
   --------------------------------------------------------------------------- */

const START_STEPS: { title: string; text: string; href: string; cta: string }[] = [
  {
    title: "Keşfet",
    text: "Türe, sezona ya da puana göre süz; ne izleyeceğini tek bakışta seç.",
    href: "/anime",
    cta: "Kataloğa göz at",
  },
  {
    title: "Listene ekle",
    text: "İzliyorum, bitirdim ya da sonra izleyeceğim — durum tek dokunuşla kaydedilir.",
    href: "/kayit",
    cta: "Ücretsiz hesap aç",
  },
  {
    title: "Kaldığın yerden devam et",
    text: "Bölüm, saniye ve cihaz fark etmez: kaldığın yer ana sayfada seni bekler.",
    href: "/giris",
    cta: "Giriş yap",
  },
];

/**
 * Misafir için üç adım. Mobilde alt alta ince satırlar; masaüstünde tek yüzeyde üç
 * sütun, aralarında dikey ayraç — üç ayrı karta bölünmüş bir yığın yok.
 */
function StartHere() {
  return (
    <section aria-label="Yeni misin?" className="flex flex-col gap-3">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-[1.15rem]">Üç adımda başla</h2>
        <Link
          href="/kayit"
          className="press inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Hesap aç <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="grid divide-y divide-border overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {START_STEPS.map((step, index) => (
          <li key={step.title} className="min-w-0">
            <Link
              href={step.href}
              className="press flex h-full items-start gap-3 p-4 transition-colors hover:bg-muted/60"
            >
              <span
                className="w-7 shrink-0 pt-px text-[1.05rem] font-semibold tabular-nums leading-6 text-muted-foreground"
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{step.title}</span>
                <span className="mt-0.5 block text-[0.82rem] leading-relaxed text-muted-foreground">
                  {step.text}
                </span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Tür kısayolları: kutulu ızgara yerine tek saran çip satırı. */
function GenreStrip() {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-1.5">
        {FEATURED_GENRES.map((genre) => (
          <li key={genre}>
            <Link
              href={`/anime?tur=${encodeURIComponent(genre)}`}
              className="press inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-field)] border border-border bg-card px-3 text-[0.82rem] font-medium text-foreground transition-colors hover:border-input hover:bg-muted"
            >
              {GENRE_LABELS[genre] ?? genre}
              <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/anime"
        className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto sm:self-start")}
      >
        Tüm kataloğu gör
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
