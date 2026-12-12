"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BottomNav } from "@/components/shell/BottomNav";
import { Footer } from "@/components/shell/Footer";
import { MegaMenu } from "@/components/shell/MegaMenu";
import { NotificationSheet } from "@/components/shell/NotificationSheet";
import { SearchOverlay } from "@/components/shell/SearchOverlay";
import { TopNav } from "@/components/shell/TopNav";
import { PlayerPrefsSync } from "@/components/player/PlayerPrefsSync";
import { disableAccountPrefsSync } from "@/lib/player/prefs";
import { AnnouncementBanner } from "@/components/announcement/AnnouncementBanner";
import { AnnouncementPopup } from "@/components/announcement/AnnouncementPopup";
import { AppPopup } from "@/components/announcement/AppPopup";
import { MaintenanceScreen } from "@/components/system/MaintenanceScreen";
import { PushRegistration } from "@/components/system/PushRegistration";
import { NativeInit } from "@/components/system/NativeInit";
import { NativeDeepLinkHandler } from "@/components/system/NativeDeepLinkHandler";
import { NativeAppUpdatePrompt } from "@/components/system/NativeAppUpdatePrompt";
import { TvSpatialNav } from "@/components/system/TvSpatialNav";
import { TvModeSync } from "@/components/system/TvModeSync";
import { TvDevToggle } from "@/components/system/TvDevToggle";
import { TvPairingScreen } from "@/components/tv/TvPairingScreen";
import { useIsTv, useTvPairPreview, useTvSkipPairing } from "@/lib/platform/capacitor";
import { AccountBlockedScreen } from "@/components/system/AccountBlockedScreen";
import { AccountFrozenScreen } from "@/components/system/AccountFrozenScreen";
import { EmailVerificationGate } from "@/components/system/EmailVerificationGate";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { GenreOnboardingGate } from "@/components/auth/GenreOnboardingGate";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { QuestCelebration } from "@/components/gamification/QuestCelebration";
import { StreakWelcome } from "@/components/home/StreakWelcome";
import { UpdatePrompt } from "@/components/update/UpdatePrompt";
import { authClient } from "@/lib/auth/auth-client";
import { AUTH_ROUTES, shouldHideChrome } from "@/lib/core/routes";
import { maintenanceScopeForPath } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

const POLL_INTERVAL_MS = 30_000;

/**
 * lg ve üzerinde yan kolon / çok kolonlu ızgara kuran sayfalar. Dar (3xl) tuvalde yan kolon
 * ana içeriği sıkıştırdığı için bu yollar lg'de daha geniş tuval alır.
 */
const WIDE_PAGE_PREFIXES = [
  // Katalog ızgarası ve anime künyesi (bölüm listesi + yan sütun) dar tuvalde sıkışıyordu.
  "/anime",
  "/topluluk",
  "/takvim",
  "/gorevler",
  "/basarimlar",
  "/liderlik",
  "/profil",
  "/bildirimler",
  "/listelerim",
  "/liste",
  "/blog",
  "/wrapped",
  "/ayarlar",
  "/davet",
  "/surum-notlari",
  "/hata-bildir",
  "/dmca",
  "/u",
] as const;

function isWidePage(pathname: string): boolean {
  return WIDE_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Uygulama kabuğu: üst çubuk (kaydırınca gizlenir), alt çubuk, menü/bildirim/arama katmanları
 * ve güncelleme istemi. Okunmamış bildirim sayısı girişli kullanıcı için düzenli yoklanır
 * (gerçek zamanlı itme Faz 5'te Cloudflare Durable Objects ile gelecek).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Üst çubuk kaydırırken gizlenmez: küçülüp yüzer (floating) kalır.
  const navHidden = false;

  function voiceSearch() {
    type SpeechRecognitionInstance = {
      lang: string;
      onresult:
        | ((event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void)
        | null;
      start: () => void;
    };
    type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "tr-TR";
    recognition.onresult = (event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) router.push(`/ara?q=${encodeURIComponent(transcript.trim())}`);
    };
    try {
      recognition.start();
    } catch {
      /* no-op */
    }
  }
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [canModerate, setCanModerate] = useState(false);
  const [canModerateUserId, setCanModerateUserId] = useState<string | null>(null);
  const [accountUserId, setAccountUserId] = useState<string | null>(null);
  const [account, setAccount] = useState<{
    banned: boolean;
    frozen?: boolean;
    emailVerified: boolean;
    reason: string | null;
    expiresAt: string | null;
  } | null>(null);
  const [maintenance, setMaintenance] = useState<{
    active: boolean;
    message: string | null;
    scopes: Record<string, boolean>;
  }>({ active: false, message: null, scopes: {} });

  const { data: session } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;
  // Oturum değiştiğinde eski kullanıcının durumu bir an bile görünmesin.
  const visibleAccount = account && accountUserId === sessionUserId ? account : null;
  const visibleCanModerate = canModerate && canModerateUserId === sessionUserId;
  const tv = useIsTv();
  const tvPairPreview = useTvPairPreview();
  const tvSkipPairing = useTvSkipPairing();
  const chromeHidden = shouldHideChrome(pathname) || tv;
  // Dev TV modunda eşleştirme ekranı oturum olsa da önizlenebilir ya da atlanabilir.
  const showPairing = tv && !tvSkipPairing && (!session?.user || tvPairPreview);
  // Sayfa genişliği artık Page bileşeninde (page-frame); okunmaz ama yol sınıflandırması raporlar için kalır.
  void isWidePage;
  const scope = maintenanceScopeForPath(pathname);
  const lockedScope = scope && maintenance.scopes[scope.flag] ? scope : null;
  // Bakım modu açıkken giriş/kayıt ekranları kapanmamalı: yönetici oturum açıp
  // bakımı kapatabilsin, engellenen kullanıcı da hesabına erişebilsin.
  const authRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  // Çıkış yapıldığında oynatıcı tercihlerinin hesaba yazılması durur (401 isteği birikmesin).
  useEffect(() => {
    if (!sessionUserId) disableAccountPrefsSync();
  }, [sessionUserId]);

  const refreshUnread = useCallback(() => {
    if (!session) return;
    fetch("/api/notifications", { cache: "no-store" })
      .then((response) =>
        response.ok ? (response.json() as Promise<{ unreadCount: number }>) : Promise.reject(),
      )
      .then((data) => setUnreadNotifications(data.unreadCount))
      .catch(() => undefined);
  }, [session]);

  useEffect(() => {
    refreshUnread();
    const interval = window.setInterval(refreshUnread, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [refreshUnread]);

  const refreshUnreadMessages = useCallback(() => {
    if (!session) return;
    fetch("/api/conversations", { cache: "no-store" })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ conversations?: { unread?: number }[] }>)
          : Promise.reject(),
      )
      .then((data) =>
        setUnreadMessages(
          (data.conversations ?? []).reduce((total, item) => total + (item.unread ?? 0), 0),
        ),
      )
      .catch(() => undefined);
  }, [session]);

  useEffect(() => {
    refreshUnreadMessages();
    const interval = window.setInterval(refreshUnreadMessages, 10_000);
    return () => window.clearInterval(interval);
  }, [refreshUnreadMessages]);

  useEffect(() => {
    if (!sessionUserId) return;
    let alive = true;
    fetch("/api/account/status", { cache: "no-store" })
      .then((response) =>
        response.ok ? (response.json() as Promise<typeof account>) : Promise.reject(),
      )
      .then((data) => {
        if (!alive || !data) return;
        setAccount(data);
        setAccountUserId(sessionUserId);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [sessionUserId]);

  // Bakım modu ve duyuru durumu: yönetim izni olanlar bakım ekranını görmez.
  useEffect(() => {
    let alive = true;
    fetch("/api/system/status", { cache: "no-store" })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{
              maintenance: boolean;
              scopes?: Record<string, boolean>;
              announcement?: { message: string } | null;
            }>)
          : Promise.reject(),
      )
      .then((data) => {
        if (alive) {
          setMaintenance({
            active: data.maintenance,
            message: data.announcement?.message ?? null,
            scopes: data.scopes ?? {},
          });
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [session]);

  useEffect(() => {
    if (!sessionUserId) return;
    let alive = true;
    fetch("/api/me/permissions", { cache: "no-store" })
      .then((response) =>
        response.ok ? (response.json() as Promise<{ canModerate: boolean }>) : Promise.reject(),
      )
      .then((data) => {
        if (!alive) return;
        setCanModerate(data.canModerate);
        setCanModerateUserId(sessionUserId);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [sessionUserId]);

  if (visibleAccount?.banned) {
    return (
      <AccountBlockedScreen
        reason={visibleAccount.reason}
        expiresAt={visibleAccount.expiresAt}
        email={session?.user?.email ?? null}
      />
    );
  }

  if (visibleAccount?.frozen) {
    return <AccountFrozenScreen />;
  }

  if ((lockedScope || maintenance.active) && !authRoute) {
    return (
      <main className="dotted-bg grid min-h-dvh place-items-center bg-background px-4 py-8">
        <MaintenanceScreen
          title={lockedScope?.title}
          message={lockedScope?.description ?? maintenance.message}
          pageScoped={Boolean(lockedScope)}
        />
      </main>
    );
  }

  return (
    <>
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        İçeriğe geç
      </a>

      <PushRegistration />
      <NativeInit />
      <NativeDeepLinkHandler />
      <TvSpatialNav />
      <TvModeSync />
      <TvDevToggle />
      <AnnouncementBanner />
      <AnnouncementPopup />
      <AppPopup />

      {chromeHidden ? null : (
        <TopNav
          hidden={navHidden}
          unreadNotifications={unreadNotifications}
          unreadMessages={unreadMessages}
          user={session?.user ?? null}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}

      {/* Sayfa kolonu: Unbound'da başlık, içerik ve altlık aynı genişliği paylaşır. */}
      <div className={cn("flex min-h-dvh w-full flex-col", !chromeHidden && "dotted-bg")}>
        <main
          id="icerik"
          tabIndex={-1}
          className={cn(
            "w-full flex-1 outline-none",
            // Giriş/kayıt ve tam ekran akışları kendi tuvalini kurar.
            chromeHidden
              ? "min-h-dvh max-w-none px-0"
              : "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))] md:pb-16",
          )}
        >
          {showPairing ? <TvPairingScreen /> : children}
        </main>
        {chromeHidden ? null : <Footer />}
      </div>

      {tv && !showPairing ? (
        <nav
          aria-label="TV kısayolları"
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-card/90 px-3 py-2 shadow-surface ring-1 ring-border backdrop-blur"
        >
          <Link href="/" className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Ana sayfa
          </Link>
          <Link href="/ara" className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Ara
          </Link>
          <button
            type="button"
            onClick={voiceSearch}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sesle ara
          </button>
          {session?.user ? (
            <>
              <Link href="/profil" className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Profil
              </Link>
              <button
                type="button"
                onClick={() => void authClient.signOut()}
                className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Çıkış yap
              </button>
            </>
          ) : null}
        </nav>
      ) : null}

      {chromeHidden ? null : <BottomNav signedIn={Boolean(session?.user)} />}

      <MegaMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        onOpenSearch={() => setSearchOpen(true)}
        canModerate={visibleCanModerate}
        signedIn={Boolean(session?.user)}
      />
      <NotificationSheet
        open={notificationsOpen}
        onOpenChange={(open) => {
          setNotificationsOpen(open);
          if (open) void refreshUnread();
        }}
        onMarkedRead={() => setUnreadNotifications(0)}
      />
      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
      <QuestCelebration />
      {sessionUserId ? <StreakWelcome /> : null}
      {sessionUserId ? <PlayerPrefsSync /> : null}
      <OnboardingTour />
      <OnboardingGate />
      <GenreOnboardingGate />
      <UpdatePrompt />
      <NativeAppUpdatePrompt />
      {visibleAccount && !visibleAccount.emailVerified ? (
        <EmailVerificationGate email={session?.user?.email ?? null} />
      ) : null}
    </>
  );
}
