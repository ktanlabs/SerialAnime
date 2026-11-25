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
        // Vitrin ekranında çubuk saydamdır: afişin bulanık ışığı tepeden görünür.
        overHero
          ? "bg-[linear-gradient(to_bottom,oklch(0_0_0/0.55)_0%,oklch(0_0_0/0.18)_62%,transparent_100%)] text-white"
          : "glass-bar border-b border-white/5 text-foreground/85",
      )}
    >
      <div className="flex h-[var(--header-h)] w-full items-center gap-1 px-3 sm:px-6 lg:px-8 lg:gap-2">
        {/* Ekran düzeni: solda menü, yanında marka; eylemler sağda. */}
        <button
          type="button"
          aria-label="Menüyü aç"
          aria-haspopup="dialog"
          data-tour="menu"
          onClick={onOpenMenu}
          className="press -ml-1 grid size-10 place-items-center rounded-full text-current hover:bg-white/10 hover:text-white lg:hidden"
        >
          <Menu className="size-[1.35rem]" aria-hidden="true" />
        </button>

        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="press rounded-lg py-1 lg:-ml-1 lg:px-1"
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

          {/* Profil: sağ uçta, ekran görüntüsündeki avatar yuvası. */}
          {user ? (
            <Link
              href="/profil"
              aria-label="Profilim"
              className="press grid size-10 place-items-center rounded-full text-current hover:bg-white/10"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- 40 px avatar; dış kaynak, boyutu sınıf belirler
                <img
                  src={user.image}
                  alt=""
                  loading="lazy"
                  className="size-8 rounded-full object-cover ring-1 ring-white/25"
                />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-white/15 text-[0.75rem] font-bold uppercase ring-1 ring-white/25">
                  {user.name.slice(0, 1)}
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/giris"
              className="press inline-flex h-10 items-center rounded-full border border-white/20 bg-white/10 px-3 text-[0.8125rem] font-semibold text-current backdrop-blur-md hover:bg-white/20"
            >
              Giriş
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
