import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Award,
  Bell,
  CalendarDays,
  ChevronRight,
  Compass,
  ListVideo,
  MessageSquare,
  MessagesSquare,
  Play,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import { GENRE_LABELS, wrappedWindow } from "@serialanime/shared";
import { AccountCard } from "@/components/profile/AccountCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { LevelBar } from "@/components/gamification/LevelBar";
import { ButtonLink, EmptyState, Page, PageHeader, Section } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { db, eq, schema } from "@serialanime/db";
import { getBalance, getEquippedItems } from "@/lib/engagement/gamification";
import { WrappedCountdown } from "@/components/wrapped/WrappedCountdown";
import { StartChecklist, type StartStep } from "@/components/onboarding/StartChecklist";
import { styleFromEquipped } from "@/lib/profile/styles";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";
import { getGenreShares, getWatchStats } from "@/lib/profile/stats";
import { getGenrePreferences } from "@/lib/profile/preferences";
import { WatchStatsCard } from "@/components/profile/WatchStatsCard";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

/** Listeler ayrı akar: kullanıcı başlığı ve kartları beklemeden görür. */
async function MyLists({ userId }: { userId: string }) {
  let lists: ListSummary[] | null = null;
  try {
    // Kartlardaki afiş şeridi için ilk üç kapak; boş listelerde sorgu zaten boş döner.
    lists = await listMyLists(userId, undefined, { covers: 3 });
  } catch (error) {
    console.error("[profil] listeler okunamadı", userId, error);
  }

  // Okuma hatası ile "hiç listesi yok" ayrı: biri yeniden denemeyi, diğeri oluşturmayı önerir.
  if (lists === null) {
    return (
      <ErrorState
        title="Listelerin okunamadı"
        description="Liste sorgusu tamamlanamadı. Sayfayı yeniden yüklemek yazdığın hiçbir şeyi kaybettirmez."
        action={
          <ButtonLink href="/listelerim/listeler" variant="secondary" size="sm">
            Listeler sayfasına git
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
        description="İzlediklerini ve planlarını listeleyerek başla; sonra buradan hızlıca aç."
        action={
          <ButtonLink href="/listelerim/listeler" size="sm">
            İlk listeni oluştur
          </ButtonLink>
        }
      />
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {lists.slice(0, 4).map((list) => (
        <li key={list.id} className="min-w-0">
          <ListSummaryCard list={list} />
        </li>
      ))}
    </ul>
  );
}

const GENRE_COLORS = ["#1f7ae0", "#8b5cf6", "#22c55e", "#f59e0b", "#ec4899"] as const;

const SHORTCUTS = [
  { href: "/bildirimler", label: "Bildirimler", icon: Bell, requiresAuth: true },
  { href: "/mesajlar", label: "Mesajlar", icon: MessageSquare, requiresAuth: true },
  { href: "/gorevler", label: "Görevler", icon: Trophy, requiresAuth: true },
  { href: "/basarimlar", label: "Başarımlar", icon: Award, requiresAuth: true },
  { href: "/wrapped", label: "Wrapped", icon: Sparkles, requiresAuth: true },
  { href: "/davet", label: "Arkadaşını davet et", icon: UserPlus, requiresAuth: true },
  { href: "/takvim", label: "Yayın takvimi", icon: CalendarDays, requiresAuth: false },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare, requiresAuth: false },
  { href: "/anime", label: "Katalog", icon: Compass, requiresAuth: false },
] as const;

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;
  const wrapped = wrappedWindow();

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
  const startSteps: StartStep[] = [
    {
      title: "Bir avatar seç",
      description: "Hazır anime avatarlarından birini seç; profilin ve gönderilerin kişiselleşsin.",
      href: "/ayarlar?bolum=profil",
      done: Boolean(user?.image),
    },
    {
      title: "Durum cümlesi yaz",
      description: "Kısa bir cümleyle kendini tanıt; profilinde görünür.",
      href: "/ayarlar?bolum=profil",
      done: Boolean(bio),
    },
    {
      title: "İlk listeni oluştur",
      description: "İzlediklerini ve planladıklarını listelere ayır.",
      href: "/listelerim/listeler",
      done: myLists.length > 0,
    },
    {
      title: "İlk görevini tamamla",
      description: "Bir bölüm izle ya da gönderi paylaş; XP ve Sakura kazan.",
      href: "/gorevler",
      done: balance.totalXp > 0,
    },
    {
      title: "Zevkini seç",
      description: "Sevdiğin türleri seç; ana sayfandaki öneriler sana göre sıralansın.",
      href: "/hosgeldin?duzenle=1",
      done: genrePreferences.genres.length > 0,
    },
  ];
  const profileStyle = styleFromEquipped(equipped);

  return (
    <Page width="wide" className="gap-4 sm:gap-6">
      {user ? (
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
      ) : (
        <>
          {/* Girişsiz görünümde sayfanın tek bir h1'i olmalı: kart kendi h2'sini çizer. */}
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
        </>
      )}

      {user && watchStats ? (
        <dl className="grid grid-cols-3 divide-x divide-border border-y py-4">
          {[
            { value: watchStats.animeStarted, label: "anime" },
            { value: watchStats.episodesWatched, label: "bölüm" },
            { value: watchStats.hoursWatched, label: "saat" },
          ].map((cell) => (
            <div key={cell.label} className="flex flex-col-reverse items-center gap-0.5 px-2 text-center">
              <dt className="text-[0.8rem] text-muted-foreground">{cell.label}</dt>
              <dd className="text-[1.6rem] font-bold leading-none tabular-nums tracking-[-0.03em]">
                {cell.value.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {user && (genreShares.length > 0 || genrePreferences.genres.length > 0) ? (
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <span className="shrink-0 text-[0.78rem] text-muted-foreground">En çok izlediği</span>
            {genreShares.length > 0
              ? genreShares.map((share, index) => (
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
              : genrePreferences.genres.slice(0, 5).map((genre) => (
                  <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                    {GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre}
                  </Link>
                ))}
          </div>
          {genreShares.length > 0 ? (
            <div className="mt-2 flex h-1.5 gap-1" aria-hidden="true">
              {genreShares.map((share, index) => (
                <span
                  key={share.genre}
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(share.percent, 4)}%`,
                    backgroundColor: GENRE_COLORS[index % GENRE_COLORS.length],
                  }}
                />
              ))}
              <span className="h-full flex-1 rounded-full bg-border" />
            </div>
          ) : null}
        </div>
      ) : null}

      {user ? (
        <nav aria-label="Profil bölümleri" className="-mb-1 flex items-center gap-5 overflow-x-auto border-b no-scrollbar">
          <a
            href="#detaylar"
            aria-current="page"
            className="shrink-0 border-b-2 border-primary pb-3 text-[0.9375rem] font-semibold text-foreground"
          >
            Detaylar
          </a>
          <a
            href="#listelerim"
            className="shrink-0 border-b-2 border-transparent pb-3 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            Listeler
          </a>
          <Link
            href="/listelerim?durum=completed"
            className="shrink-0 border-b-2 border-transparent pb-3 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            Puanlamalar
          </Link>
          <Link
            href="/topluluk"
            className="shrink-0 border-b-2 border-transparent pb-3 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            İncelemeler
          </Link>
          <Link
            href="/topluluk"
            className="shrink-0 border-b-2 border-transparent pb-3 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            Yorumlar
          </Link>
        </nav>
      ) : null}

      {user ? (
        <Link
          href="/wrapped"
          className="press flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-accent"
        >
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-control bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_55%,var(--card)),color-mix(in_oklab,var(--sakura)_45%,var(--card)))] text-white"
          >
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block whitespace-nowrap text-[0.8125rem] font-bold leading-snug">
              {new Date().getFullYear()} Yıl Özetin hazır
            </span>
            <span className="mt-0.5 block text-[0.78rem] leading-snug text-muted-foreground">
              En çok izlediklerin, serin ve izleyici tipin kartlarda.
            </span>
          </span>
          <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground">
            <Play className="size-3.5 fill-current" aria-hidden="true" />
            Göz at
          </span>
        </Link>
      ) : null}

      <div id="detaylar" className="scroll-mt-20">
        {user ? <ProfileShowcase showcase={showcase} isSelf /> : null}

        {watchStats ? <WatchStatsCard stats={watchStats} isSelf /> : null}
      </div>

      {user ? (
        <section aria-label="Kısayollar" className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold">Kısayollar</h2>
          {/* Mobilde yatay kaydırılan kısayol şeridi: dikey listeyi kısaltır. */}
          <ul className="no-scrollbar -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0">
            {SHORTCUTS.map((item) => (
              <li key={item.href} className="w-[8.5rem] shrink-0 snap-start lg:w-auto">
                <Link
                  href={item.href}
                  className="press flex h-full items-center gap-2.5 rounded-control border bg-card p-3 hover:bg-accent"
                >
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
                    aria-hidden="true"
                  >
                    <item.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.82rem] font-medium">{item.label}</span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {user ? (
        <section aria-label="İlerleme" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Seviye</p>
            <Link href="/gorevler" className="press text-xs font-semibold text-primary hover:underline">
              Görevler
            </Link>
          </div>
          <LevelBar />
          {!wrapped.isOpen ? (
            <WrappedCountdown periodKey={wrapped.periodKey} opensAt={wrapped.opensAt.toISOString()} />
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          {user ? <StartChecklist steps={startSteps} /> : null}

          {user ? (
            <Section
              id="listelerim"
              title="Listelerim"
              eyebrow="Kütüphane"
              action={
                <Link href="/listelerim" className="press text-sm font-medium text-primary hover:underline">
                  Tümü
                </Link>
              }
            >
              <Suspense
                fallback={
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden="true">
                    {[0, 1].map((key) => (
                      <Skeleton key={key} className="h-[13.5rem] rounded-xl" />
                    ))}
                  </div>
                }
              >
                <MyLists userId={user.id} />
              </Suspense>
            </Section>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]" aria-label="Hesap">
          {user ? (
            <div className="rounded-control border bg-card p-4">
              <p className="kicker mb-2.5">Oturum</p>
              <AccountCard email={profileRows[0]?.email ?? ""} />
            </div>
          ) : null}
          {user ? (
            <Link
              href="/ayarlar"
              className="press flex items-center justify-between gap-2 rounded-control bg-muted/50 px-4 py-3 text-sm font-medium hover:bg-muted"
            >
              Ayarlar
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          ) : null}
        </aside>
      </div>
    </Page>
  );
}
