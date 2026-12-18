"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BottomNav } from "@/components/shell/BottomNav";
import { Footer } from "@/components/shell/Footer";
import { MegaMenu } from "@/components/shell/MegaMenu";
import { NotificationSheet } from "@/components/shell/NotificationSheet";
import { SearchOverlay } from "@/components/shell/SearchOverlay";
import { TopNav } from "@/components/shell/TopNav";
import { PlayerPrefsSync } from "@/components/player/PlayerPrefsSync";
import { PlayerHostProvider } from "@/components/player/PlayerHostProvider";
import { WatchRoomProvider } from "@/components/player/WatchRoomProvider";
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
import { TvPairingScreen } from "@/components/tv/TvPairingScreen";
import { TvNav } from "@/components/tv/TvNav";
import { useIsTv } from "@/lib/platform/capacitor";
import { AccountBlockedScreen } from "@/components/system/AccountBlockedScreen";
import { AccountDeletionScreen } from "@/components/system/AccountDeletionScreen";
import { AccountFrozenScreen } from "@/components/system/AccountFrozenScreen";
import { AccountNoticeBanner } from "@/components/system/AccountNoticeBanner";
import { AccountStatusProvider, DEFAULT_ACCOUNT_STATUS, type AccountStatus } from "@/components/system/AccountStatusProvider";
import { KeyboardViewport } from "@/components/system/KeyboardViewport";
import { ExternalLinkWarning } from "@/components/system/ExternalLinkWarning";
import { EmailVerificationGate } from "@/components/system/EmailVerificationGate";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { GenreOnboardingGate } from "@/components/auth/GenreOnboardingGate";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { QuestCelebration } from "@/components/gamification/QuestCelebration";
import { NewYearLayer } from "@/components/theme/NewYearLayer";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [canModerate, setCanModerate] = useState(false);
  const [canModerateUserId, setCanModerateUserId] = useState<string | null>(null);
  const [accountUserId, setAccountUserId] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountStatus | null>(null);
  const [maintenance, setMaintenance] = useState<{
    active: boolean;
    message: string | null;
    scopes: Record<string, boolean>;
  }>({ active: false, message: null, scopes: {} });

  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;
  // Oturum değiştiğinde eski kullanıcının durumu bir an bile görünmesin.
  const visibleAccount = account && accountUserId === sessionUserId ? account : null;
  const visibleCanModerate = canModerate && canModerateUserId === sessionUserId;
  const tv = useIsTv();
  useEffect(() => {
    console.info("[tv] appshell", { tv, pathname });
  }, [tv, pathname]);
  const chromeHidden = shouldHideChrome(pathname) || tv;

  // TV'de topluluk ve mesajlaşma sayfaları kullanılmaz: ana sayfaya döndür.
  useEffect(() => {
    if (!tv) return;
    if (pathname.startsWith("/topluluk") || pathname.startsWith("/mesajlar")) {
      router.replace("/");
    }
  }, [tv, pathname, router]);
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
    if (tv) return;
    refreshUnread();
    const interval = window.setInterval(refreshUnread, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [refreshUnread, tv]);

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
    if (tv) return;
    refreshUnreadMessages();
    const interval = window.setInterval(refreshUnreadMessages, 10_000);
    return () => window.clearInterval(interval);
  }, [refreshUnreadMessages, tv]);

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
              maintenanceMessage?: string | null;
            }>)
          : Promise.reject(),
      )
      .then((data) => {
        if (alive) {
          setMaintenance({
            active: data.maintenance,
            message: data.announcement?.message ?? data.maintenanceMessage ?? null,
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
        username={(session?.user as { username?: string | null } | undefined)?.username ?? null}
        sanctionId={visibleAccount.sanctionId ?? null}
        appealStatus={visibleAccount.appealStatus ?? null}
        appealMessage={visibleAccount.appealMessage ?? null}
        appealSubmittedAt={visibleAccount.appealSubmittedAt ?? null}
        appealReviewNote={visibleAccount.appealReviewNote ?? null}
      />
    );
  }

  if (visibleAccount?.deletionRequested) {
    return <AccountDeletionScreen scheduledAt={visibleAccount.deletionScheduledAt ?? null} />;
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
    <AccountStatusProvider value={visibleAccount ?? DEFAULT_ACCOUNT_STATUS}>
    <WatchRoomProvider signedIn={Boolean(session?.user)}>
      <PlayerHostProvider>
        <>
      <KeyboardViewport />
      <ExternalLinkWarning />
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        İçeriğe geç
      </a>

      <NewYearLayer />
      <PushRegistration />
      <NativeInit />
      <NativeDeepLinkHandler />
      <TvSpatialNav />
      <AnnouncementBanner />
      <AnnouncementPopup />
      <AppPopup />

      {chromeHidden ? null : (
        <>
          <TopNav
            hidden={navHidden}
            unreadNotifications={unreadNotifications}
            unreadMessages={unreadMessages}
            user={session?.user ?? null}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onOpenMenu={() => setMenuOpen(true)}
          />
          <AccountNoticeBanner />
        </>
      )}

      {/* Sayfa kolonu: Unbound'da başlık, içerik ve altlık aynı genişliği paylaşır. */}
      <div className={cn("flex min-h-dvh w-full flex-col", !chromeHidden && "dotted-bg")}>
        {tv ? <TvNav signedIn={Boolean(session?.user)} /> : null}
        <main
          id="icerik"
          tabIndex={-1}
          className={cn(
            "w-full flex-1 outline-none",
            // Giriş/kayıt ve tam ekran akışları kendi tuvalini kurar.
            chromeHidden
              ? "min-h-dvh max-w-none px-0"
              : // İlk boyamada iskelet varken altlık akışın ikinci parçasında gelir.
                // Ana içerik en az bir ekran yüksekliği kaplarsa altlık görünür alanın altında
                // kalır ve gecikmeli eklenmesi kayma (CLS) yaratmaz.
                "min-h-[calc(100dvh-var(--header-h))] pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))] md:pb-16",
          )}
        >
          {/*
            TV'de girişli değilken eşleştirme ekranı açılır. Giriş/kayıt ve eşleştirme
            sayfaları kendi içeriklerini gösterir: şifreyle giriş de mümkün kalsın.
          */}
          {tv && !sessionPending && !session?.user && !authRoute ? <TvPairingScreen /> : children}
        </main>
        {chromeHidden ? null : <Footer />}
      </div>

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
      </PlayerHostProvider>
    </WatchRoomProvider>
    </AccountStatusProvider>
  );
}
