import Link from "next/link";
import { Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import { currentSeason, GENRE_LABELS, SEASON_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import {
  ArrowRight,
  BookmarkPlus,
  CalendarDays,
  Compass,
  ListVideo,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { LatestEpisodesRail } from "@/components/anime/LatestEpisodesRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { DailyQuestCard } from "@/components/home/DailyQuestCard";
import { HomeHero } from "@/components/home/HomeHero";
import { StreakCard } from "@/components/home/StreakCard";
import { TrendingBoard } from "@/components/home/TrendingBoard";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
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
 * Ana Sayfa — mobil önce.
 *
 * Tek kolon akış: vitrin → (girişliyse) kaldığın yer → sezon → trend → yeni →
 * topluluk → türler. Bölümler numaralı ve çizgiyle ayrılmış; her raf ekranın
 * kenarına kadar kayıyor, masaüstünde içerik geniş kolona yayılıyor.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());

  return (
    <div className="flex min-w-0 flex-col gap-8 py-4 sm:gap-12 sm:py-6">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection
          viewer={viewer}
          greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null}
        />
      </Suspense>

      <QuickLinks />

      {sessionUser ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
          <Suspense fallback={<RailSkeleton />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
          <div className="flex flex-col gap-3">
            <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
              <StreakCard userId={sessionUser.id} />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
              <DailyQuestCard userId={sessionUser.id} />
            </Suspense>
          </div>
        </div>
      ) : (
        <StartHere />
      )}

      <SectionBlock
        index="01"
        title="Senin için"
        accent="sakura"
        neon
        hint={sessionUser ? "İzlediklerine göre seçildi" : "Topluluğun favorileri"}
      >
        <Suspense fallback={<RailSkeleton />}>
          <ForYouSection viewer={viewer} userId={sessionUser?.id ?? null} />
        </Suspense>
      </SectionBlock>

      <SectionBlock
        index="02"
        title="Bu sezon"
        accent="mikan"
        neon
        hint={`${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
      >
        <Suspense fallback={<RailSkeleton />}>
          <SeasonSection viewer={viewer} season={season} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="03" title="Trend" accent="primary" hint="Bu hafta en çok izlenenler">
        <Suspense fallback={<RailSkeleton count={6} />}>
          <TrendingSection viewer={viewer} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="04" title="En çok izleyenler" accent="sakura" hint="Topluluğun kütüphanesinden">
        <Suspense fallback={<RailSkeleton count={6} />}>
          <MostWatchedSection viewer={viewer} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="05" title="En yüksek puanlı" accent="mikan" hint="Puanı 7.0 ve üzeri">
        <Suspense fallback={<RailSkeleton count={6} />}>
          <TopRatedSection viewer={viewer} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="06" title="Son eklenen bölümler" accent="primary" hint="Yayın takviminden">
        <Suspense fallback={<RailSkeleton count={4} />}>
          <RecentEpisodesSection viewer={viewer} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="07" title="Yeni eklenenler" accent="sakura" hint="Katalogdaki son kayıtlar">
        <Suspense fallback={<RailSkeleton />}>
          <NewestSection viewer={viewer} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="08" title="Topluluk" accent="mikan" hint="Son gönderiler">
        <Suspense fallback={<RailSkeleton count={3} />}>
          <CommunitySection viewerId={sessionUser?.id ?? null} />
        </Suspense>
      </SectionBlock>

      <SectionBlock index="09" title="Türe göre gez" accent="primary" hint="Tek dokunuşla süz">
        <GenreStrip />
      </SectionBlock>
    </div>
  );
}

const QUICK_LINKS = [
  { href: "/anime", label: "Katalog", icon: Compass },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo },
] as const;

/** Dört sabit hedef: ana sayfadan çıkmadan en sık gidilen yerlere tek dokunuş. */
function QuickLinks() {
  return (
    <nav aria-label="Hızlı erişim" className="grid grid-cols-4 gap-2">
      {QUICK_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="press flex flex-col items-center gap-1.5 rounded-xl bg-card py-3 ring-1 ring-foreground/10 hover:ring-foreground/20"
        >
          <link.icon className="size-[1.15rem] text-muted-foreground" aria-hidden="true" />
          <span className="text-[0.68rem] font-medium">{link.label}</span>
        </Link>
      ))}
    </nav>
  );
}

function HeroSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-[26rem] w-full rounded-2xl sm:h-[22rem] lg:h-[26rem]" />
    </div>
  );
}

type SectionAccent = "primary" | "sakura" | "mikan";

/**
 * Bölüm rengi: her blok kendi renk ailesiyle ayrı bir kart olarak durur.
 * Amaç bölümleri bir bakışta ayırt etmek; süs değil, hiyerarşi. Renk yalnızca başlık
 * bandı ve numara rozetinde yoğun, gövdede kart rengine döner — içerik okunabilir kalır.
 */
const SECTION_ACCENTS: Record<SectionAccent, { tone: string; on: string; glow: string; ring: string; chip: string }> = {
  primary: {
    tone: "var(--primary)",
    on: "var(--primary-foreground)",
    glow: "color-mix(in oklab, var(--primary) 14%, var(--card))",
    ring: "color-mix(in oklab, var(--primary) 34%, var(--border))",
    chip: "color-mix(in oklab, var(--primary) 12%, var(--card))",
  },
  sakura: {
    tone: "var(--sakura)",
    on: "var(--sakura-foreground)",
    glow: "color-mix(in oklab, var(--sakura) 13%, var(--card))",
    ring: "color-mix(in oklab, var(--sakura) 30%, var(--border))",
    chip: "color-mix(in oklab, var(--sakura) 12%, var(--card))",
  },
  mikan: {
    tone: "var(--mikan)",
    on: "var(--mikan-foreground)",
    glow: "color-mix(in oklab, var(--mikan) 15%, var(--card))",
    ring: "color-mix(in oklab, var(--mikan) 34%, var(--border))",
    chip: "color-mix(in oklab, var(--mikan) 13%, var(--card))",
  },
};

/**
 * Numaralı bölüm kartı.
 *
 * Önceden bölümler yalnızca ince bir çizgiyle ayrılıyordu; kaydırırken nerede yeni bir
 * bölümün başladığı kayboluyordu. Artık her bölüm kendi renkli başlık bandı, dolgulu
 * gövdesi ve yuvarlatılmış çerçevesiyle ayrı bir yüzey.
 */
function SectionBlock({
  index,
  title,
  hint,
  accent = "primary",
  neon = false,
  children,
}: {
  index: string;
  title: string;
  hint?: string;
  accent?: SectionAccent;
  /** Öne çıkan raflar: hafif neon çerçeve ve yavaş bir ışık geçişi (yalnızca 01 ve 02). */
  neon?: boolean;
  children: React.ReactNode;
}) {
  const tone = SECTION_ACCENTS[accent];
  return (
    <section
      aria-label={title}
      className={cn("relative overflow-hidden rounded-2xl border", neon && "neon-section")}
      style={
        {
          background: `linear-gradient(180deg, ${tone.glow} 0%, var(--card) 62%)`,
          borderColor: tone.ring,
          ...(neon ? { "--neon-tone": tone.tone } : null),
        } as React.CSSProperties
      }
    >
      {/* Üst kenarda bölüm renginde ince şerit: kaydırırken blok sınırı hemen görünür. */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ background: `linear-gradient(90deg, ${tone.tone}, transparent 85%)` }}
      />

      {/* Neon raflarda üstten geçen yavaş ışık: hareket azaltma tercihinde durur. */}
      {neon ? <span aria-hidden="true" className="neon-sheen" /> : null}

      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-2.5 pt-3.5 sm:px-4 sm:pb-3 sm:pt-4">
        <span
          className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[0.72rem] font-extrabold tabular-nums shadow-sm"
          style={{ backgroundColor: tone.tone, color: tone.on }}
          aria-hidden="true"
        >
          {index}
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[1.1rem] font-bold tracking-[-0.025em] sm:text-xl">{title}</h2>
        {hint ? (
          <p
            className="hidden shrink-0 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold text-muted-foreground sm:block"
            style={{ backgroundColor: tone.chip }}
          >
            {hint}
          </p>
        ) : null}
      </header>

      <div className="px-3 pb-3.5 sm:px-4 sm:pb-4">{children}</div>
    </section>
  );
}

async function HeroSection({
  viewer,
  greeting,
}: {
  viewer: ContentViewer | null;
  greeting: string | null;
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
  return <HomeHero items={items} greeting={greeting} />;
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
      items={items.map((item) => item.anime)}
      emptyText="Öneri hazırlanamadı; biraz sonra tekrar bak."
      href="/anime?sirala=score"
      actionLabel="Tümünü gör"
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

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTrending(viewer, 14));
  return <TrendingBoard items={items} />;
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
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
      href={`/anime?sezon=${season.season}&yil=${season.year}`}
      actionLabel="Tümünü gör"
    />
  );
}

async function MostWatchedSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listMostWatched(viewer, 12));
  return (
    <AnimeRail
      title="En çok izleyenler"
      items={items}
      emptyText="İzleme listeleri doldukça bu raf kendiliğinden oluşur."
      href="/anime"
      actionLabel="Tümü"
    />
  );
}

async function TopRatedSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTopRated(viewer, 12));
  return (
    <AnimeRail
      title="En yüksek puanlı"
      items={items}
      emptyText="Henüz yeterli puan toplanan yapım yok."
      href="/anime?sirala=score"
      actionLabel="Tümü"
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
      items={items}
      emptyText="Kataloğa henüz yeni kayıt eklenmedi."
      href="/anime?sirala=newest"
      actionLabel="Tümü"
    />
  );
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page =
    (await withTimeout(listTimeline({ viewerId, limit: 3 }), LIST_TIMEOUT_MS)) ?? {
      posts: [],
      nextCursor: null,
    };
  return <CommunityHighlights posts={page.posts} />;
}

/* ---------------------------------------------------------------------------
   Yeni ziyaretçi: hesap açmadan da ne yapacağı belli.
   --------------------------------------------------------------------------- */

const START_STEPS: { icon: LucideIcon; title: string; text: string; href: string; cta: string }[] =
  [
    {
      icon: Compass,
      title: "Keşfet",
      text: "Türe, sezona ya da puana göre süz; ne izleyeceğini tek bakışta seç.",
      href: "/anime",
      cta: "Kataloğa göz at",
    },
    {
      icon: BookmarkPlus,
      title: "Listene ekle",
      text: "İzliyorum, bitirdim ya da sonra izleyeceğim — durum tek dokunuşla kaydedilir.",
      href: "/kayit",
      cta: "Ücretsiz hesap aç",
    },
    {
      icon: Sparkles,
      title: "Kaldığın yerden devam et",
      text: "Bölüm, saniye ve cihaz fark etmez: kaldığın yer ana sayfada seni bekler.",
      href: "/giris",
      cta: "Giriş yap",
    },
  ];

function StartHere() {
  return (
    <section aria-label="Yeni misin?" className="flex flex-col gap-3">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.05rem] font-semibold tracking-[-0.02em]">Üç adımda başla</h2>
        <Link
          href="/kayit"
          className="press inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Hesap aç <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="flex flex-col gap-2">
        {START_STEPS.map((step, index) => (
          <li key={step.title}>
            <Link
              href={step.href}
              className="press flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 hover:border-input"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <step.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-1.5">
                  <span className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm font-semibold">{step.title}</span>
                </span>
                <span className="mt-0.5 block text-[0.82rem] leading-relaxed text-muted-foreground">
                  {step.text}
                </span>
              </span>
              <ArrowRight
                className="mt-2 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Tür kısayolları: mobilde iki kolon, masaüstünde dört. */
function GenreStrip() {
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {FEATURED_GENRES.map((genre) => (
          <li key={genre}>
            <Link
              href={`/anime?tur=${encodeURIComponent(genre)}`}
              className="press flex h-11 items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:border-input"
            >
              {GENRE_LABELS[genre] ?? genre}
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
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
