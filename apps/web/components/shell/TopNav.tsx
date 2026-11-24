"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Menu, MessageCircle, Search } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

export interface TopNavUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

interface TopNavProps {
  hidden: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  user?: TopNavUser | null;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-sakura px-1 text-[10px] font-semibold leading-4 text-sakura-foreground ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

/**
 * Üst çubuk — yayın platformu kabuğu.
 *
 * Sayfanın tepesinde şeffaftır: vitrin görselinin üstünde yalnızca ince bir
 * karartma durur, böylece afiş ekranın tamamını kaplar. Aşağı kaydırınca cam
 * yüzeye döner ve okunurluğu korur. Aşağı kaydırırken tamamen gizlenir, yukarı
 * kaydırınca geri gelir.
 *
 * Mobil: marka, arama, mesajlar, bildirim, menü. Masaüstü: arama kapsülü ve
 * bildirimler — gezinme yan menüde.
 */
export function TopNav({
  hidden,
  unreadNotifications,
  unreadMessages,
  user,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Yalnızca vitrinli sayfaların tepesinde tamamen şeffaf başlar.
  const overHero = (pathname === "/" || /^\/anime\/[^/]+$/.test(pathname)) && !scrolled;

  return (
    <header
      className={cn(
        "safe-top fixed inset-x-0 top-0 z-40 lg:left-60",
        "transition-[transform,background-color,backdrop-filter] duration-300 ease-out will-change-transform",
        hidden && "-translate-y-[130%]",
        overHero
          ? "bg-gradient-to-b from-black/70 via-black/25 to-transparent"
          : "glass-bar border-b border-white/5",
      )}
    >
      <div
        className={cn(
          "flex h-[var(--header-h)] w-full items-center gap-2 px-4 sm:px-6 lg:px-8",
          // Vitrinin üstünde gezinme her temada beyaz okunur; cam yüzeyde temanın metni geçerlidir.
          overHero ? "text-white" : "text-foreground/85",
        )}
      >
        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="press -ml-1 rounded-lg px-1 py-1 lg:hidden"
        >
          <BrandLockup compact />
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Ara"
            data-tour="search"
            className={cn(
              "press flex size-10 items-center justify-center rounded-full text-current",
              "hover:bg-white/10 hover:text-white",
              "lg:h-9 lg:w-72 lg:justify-start lg:gap-2 lg:rounded-full lg:bg-white/10 lg:px-4 lg:ring-1 lg:ring-white/10 lg:backdrop-blur-sm",
            )}
          >
            <Search className="size-[1.1rem] shrink-0" aria-hidden="true" />
            <span className="hidden text-sm text-muted-foreground lg:block">Anime, kişi veya gönderi ara</span>
            <kbd className="ml-auto hidden shrink-0 rounded-full border border-white/15 bg-white/5 px-1.5 py-0.5 font-sans text-[0.62rem] font-medium text-muted-foreground lg:block">
              /
            </kbd>
          </button>

          {user ? (
            <Link
              href="/mesajlar"
              aria-label={withCount("Mesajlar", unreadMessages)}
              className="press relative grid size-10 place-items-center rounded-full text-current hover:bg-white/10 hover:text-white"
            >
              <MessageCircle className="size-[1.1rem]" aria-hidden="true" />
              <CountBadge count={unreadMessages} />
            </Link>
          ) : null}

          {user ? (
            <button
              type="button"
              aria-label={withCount("Bildirimler", unreadNotifications)}
              aria-haspopup="dialog"
              data-tour="notifications"
              onClick={onOpenNotifications}
              className="press relative grid size-10 place-items-center rounded-full text-current hover:bg-white/10 hover:text-white"
            >
              <Bell className="size-[1.1rem]" aria-hidden="true" />
              <CountBadge count={unreadNotifications} />
            </button>
          ) : null}

          <button
            type="button"
            aria-label="Menüyü aç"
            aria-haspopup="dialog"
            data-tour="menu"
            onClick={onOpenMenu}
            className="press grid size-10 place-items-center rounded-full text-current hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Menu className="size-[1.2rem]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
