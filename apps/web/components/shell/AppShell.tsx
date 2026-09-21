"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/shell/BottomNav";
import { MegaMenu } from "@/components/shell/MegaMenu";
import { NotificationSheet } from "@/components/shell/NotificationSheet";
import { SearchOverlay } from "@/components/shell/SearchOverlay";
import { TopNav } from "@/components/shell/TopNav";
import { UpdatePrompt } from "@/components/update/UpdatePrompt";
import { useHideOnScroll } from "@/lib/hooks";
import { shouldHideChrome } from "@/lib/routes";
import { cn } from "@/lib/cn";

/**
 * Uygulama kabuğu: üst çubuk (kaydırınca gizlenir), alt çubuk, menü/bildirim/arama katmanları
 * ve güncelleme istemi. Okunmamış sayaçlar Faz 4–5'te realtime kanalından beslenecek.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const navHidden = useHideOnScroll();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const chromeHidden = shouldHideChrome(pathname);

  return (
    <>
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg"
      >
        İçeriğe geç
      </a>

      {chromeHidden ? null : (
        <TopNav
          hidden={navHidden}
          unreadNotifications={0}
          unreadMessages={0}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}

      <main
        id="icerik"
        tabIndex={-1}
        className={cn(
          "mx-auto w-full max-w-3xl px-4 outline-none",
          chromeHidden
            ? "min-h-dvh"
            : "min-h-dvh pt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))]",
        )}
      >
        {children}
      </main>

      {chromeHidden ? null : <BottomNav />}

      <MegaMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        onOpenSearch={() => setSearchOpen(true)}
      />
      <NotificationSheet open={notificationsOpen} onOpenChange={setNotificationsOpen} />
      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
      <UpdatePrompt />
    </>
  );
}
