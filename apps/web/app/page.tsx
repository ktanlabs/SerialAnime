import Link from "next/link";
import { Suspense } from "react";
import { currentSeason, GENRE_LABELS, SEASON_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowRight, BookmarkPlus, Compass, ListChecks, Sparkles } from "lucide-react";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { DailyQuestCard } from "@/components/home/DailyQuestCard";
import { HomeHero } from "@/components/home/HomeHero";
import { TrendingBoard } from "@/components/home/TrendingBoard";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import { Page, Section, SectionRule } from "@/components/ui/kit";
import { listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { listTimeline } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";
import type { LucideIcon } from "lucide-react";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/** Ana sayfada öne çıkan türler (kataloğa hızlı giriş). */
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

/**
 * Ana Sayfa.
 *
 * Yeni gelen biri ilk ekranda ne izleyeceğini, ikinci ekranda nereden devam edeceğini,
 * üçüncü ekranda başka ne olduğunu görür. Bölümler kendi `Suspense` sınırları içinde
 * akar: veritabanı yavaşsa iskeletler anında boyanır, bölümler hazır oldukça oturur.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());

  return (
    <Page width="wide" className="gap-10 sm:gap-14">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null} />
      </Suspense>

      {sessionUser ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <Suspense fallback={<RailSkeleton />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-[var(--radius-card)]" />}>
            <DailyQuestCard userId={sessionUser.id} />
          </Suspense>
        </div>
      ) : (
        <StartHere />
      )}

      <SectionRule tone="accent" />

      <Suspense fallback={<RailSkeleton count={6} />}>
        <TrendingSection viewer={viewer} />
      </Suspense>

      <SectionRule tone="mikan" />

      <div className="grid gap-10 xl:grid-cols-2 xl:gap-12">
        <Suspense fallback={<RailSkeleton />}>
          <SeasonSection viewer={viewer} season={season} />
        </Suspense>
        <Suspense fallback={<RailSkeleton />}>
          <NewestSection viewer={viewer} />
        </Suspense>
      </div>

      <SectionRule tone="success" />

      <Suspense fallback={<RailSkeleton count={3} />}>
        <CommunitySection viewerId={sessionUser?.id ?? null} />
      </Suspense>

      <SectionRule tone="sakura" />

      <GenreStrip />
    </Page>
  );
}

function HeroSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]" role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <div className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface">
        <Skeleton className="aspect-[16/10] w-full rounded-none sm:aspect-[2.1/1]" />
        <div className="flex flex-col gap-2.5 p-4 sm:p-6">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
      <Skeleton className="hidden h-full w-full rounded-[var(--radius-sheet)] lg:block" />
    </div>
  );
}

async function HeroSection({ viewer, greeting }: { viewer: ContentViewer | null; greeting: string | null }) {
  const [spotlight, seasonal] = await Promise.allSettled([
    listSpotlight(viewer, 3),
    listSeason(viewer, currentSeason(new Date()), 3),
  ]);
  const items =
    spotlight.status === "fulfilled" && spotlight.value.length > 0
      ? spotlight.value
      : seasonal.status === "fulfilled"
        ? seasonal.value.map((item) => ({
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

async function ContinueWatchingSection({ viewer, userId }: { viewer: ContentViewer | null; userId: string }) {
  const items = await listContinueWatching(viewer, userId, 10).catch(() => []);
  return <ContinueWatchingRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await listTrending(viewer, 14).catch(() => []);
  return <TrendingBoard items={items} />;
}

async function SeasonSection({ viewer, season }: { viewer: ContentViewer | null; season: ReturnType<typeof currentSeason> }) {
  const items = await listSeason(viewer, season, 10).catch(() => []);
  return (
    <AnimeRail
      eyebrow={`${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
      title="Bu sezon"
      tone="success"
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
      href={`/anime?sezon=${season.season}&yil=${season.year}`}
      actionLabel="Tümünü gör"
    />
  );
}

async function NewestSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await listNewest(viewer, 10).catch(() => []);
  return (
    <AnimeRail
      eyebrow="Taze"
      title="Yeni eklenenler"
      tone="mikan"
      items={items}
      emptyText="Kataloğa henüz yeni kayıt eklenmedi."
      href="/anime?sirala=yeni"
      actionLabel="Tümü"
    />
  );
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page = await listTimeline({ viewerId, limit: 3 }).catch(() => ({ posts: [], nextCursor: null }));
  return <CommunityHighlights posts={page.posts} />;
}

/* ---------------------------------------------------------------------------
   Yeni ziyaretçi için ilk üç adım: hesap açmadan da anlaşılır.
   Girişli kullanıcıya gösterilmez; onun yerine kişisel raf var.
   --------------------------------------------------------------------------- */

const START_STEPS: { icon: LucideIcon; title: string; text: string; href: string; cta: string }[] = [
  {
    icon: Compass,
    title: "Keşfet",
    text: "Sezona, türe ya da puana göre süz; tek bakışta ne izleyeceğini seç.",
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
    <Section
      eyebrow="Yeni misin?"
      title="Üç adımda başla"
      tone="accent"
      action={
        <Link
          href="/kayit"
          className="press hidden items-center gap-1 rounded-[var(--radius-field)] px-1 text-sm font-medium text-accent hover:underline sm:inline-flex"
        >
          Hesap aç <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      }
    >
      <ul className="hairline-grid sm:grid-cols-3">
        {START_STEPS.map((step) => (
          <li key={step.title}>
            <Link href={step.href} className="lift group flex h-full flex-col gap-2.5 p-4 sm:p-5">
              <span className="grid size-9 place-items-center rounded-[var(--radius-field)] bg-accent-soft text-accent">
                <step.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold">{step.title}</span>
              <span className="text-sm leading-relaxed text-muted text-pretty">{step.text}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-accent">
                {step.cta}
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Tür kısayolları: tek dokunuşla süzgeçli kataloğa gider. */
function GenreStrip() {
  return (
    <Section
      eyebrow="Keşif"
      title="Türe göre gez"
      tone="sakura"
      reveal
      action={
        <Link
          href="/anime"
          className="press inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-field)] px-1 text-sm font-medium text-muted transition-colors hover:text-fg"
        >
          Tüm katalog
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      }
    >
      <ul className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {FEATURED_GENRES.map((genre) => (
          <li key={genre}>
            <Link
              href={`/anime?tur=${encodeURIComponent(genre)}`}
              className="press flex h-12 items-center justify-between gap-2 px-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
            >
              {GENRE_LABELS[genre] ?? genre}
              <ArrowRight className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <ListChecks className="size-3.5" aria-hidden="true" />
        Süzgeçler adres çubuğuna yazılır; bulduğun listeyi paylaşabilirsin.
      </p>
    </Section>
  );
}
