"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Bell, Menu, MessageCircle, Search } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { ProfileMenu } from "@/components/shell/ProfileMenu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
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

/**
 * Gezinme yolları — Unbound'ın üst çubuğu gibi tek satır, kapsül içinde.
 * Alt çubuk (mobil) ayrı kalır; burada masaüstü gezinmesi durur.
 */
const ROUTES = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/anime", label: "Anime" },
  { href: "/takvim", label: "Takvim" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/listelerim", label: "Listelerim" },
] as const;

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

/**
 * Üst çubuk — Unbound düzeni.
 *
 * Ortada marka, yanında tek bir kapsül gezinme; solda logo, sağda eylemler.
 * Çubuk çevresinde kutu yoktur: sayfa zemininin üstünde durur, kaydırınca
 * ince bir cam şeride döner ve okunurluğu korur.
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
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Geçerli yol kapsülde işaretlenir; alt sayfalar üst yolun altında sayılır.
  const active =
    ROUTES.find(
      (route) => route.href !== "/" && (pathname === route.href || pathname.startsWith(`${route.href}/`)),
    )?.href ?? (pathname === "/" ? "/" : null);

  return (
    <header className="flex flex-col items-center">
      <div
        id="header"
        className={cn(
          "page-frame sticky top-0 z-40",
          "transition-[transform,background-color,box-shadow] duration-300 ease-out",
          hidden && "-translate-y-[130%]",
          scrolled
            ? "bg-background/85 shadow-[inset_0_-1px_0_var(--border)] backdrop-blur-xl"
            : "bg-transparent",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 md:grid md:h-[4.5rem] md:grid-cols-[1fr_auto_1fr]">
          <Link
            href="/"
            aria-label="SerialAnime ana sayfa"
            className="press-flat flex h-11 items-center justify-self-start rounded-control pr-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-halo"
          >
            <BrandLockup compact />
          </Link>

          <Segmented value={active} tone="header" className="hidden md:flex">
            {ROUTES.map((route) => (
              <SegmentedItem key={route.href} value={route.href} href={route.href} className="text-base tracking-tight">
                {route.label}
              </SegmentedItem>
            ))}
          </Segmented>

          <div className="col-start-3 flex items-center justify-self-end gap-1.5 md:gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={onOpenSearch}
              aria-label="Ara"
              data-tour="search"
              className="md:hidden"
            >
              <Search aria-hidden="true" />
            </Button>

            {/* Masaüstünde arama kapsülü: gömük alan görünümü, tıklayınca katman açılır. */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Ara"
              data-tour="search"
              className="field press-flat hidden h-11 items-center gap-2 px-3.5 text-sm text-muted-foreground md:flex md:w-56 lg:w-64"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Anime, kişi veya gönderi ara</span>
              <kbd className="ml-auto hidden shrink-0 rounded-item bg-accent px-1.5 py-0.5 font-sans text-[0.65rem] font-medium shadow-key lg:block">
                /
              </kbd>
            </button>

            {user ? (
              <Link
                href="/mesajlar"
                aria-label={withCount("Mesajlar", unreadMessages)}
                className="press-flat relative grid size-11 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <MessageCircle className="size-[1.15rem]" aria-hidden="true" />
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
                className="press-flat relative grid size-11 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Bell className="size-[1.15rem]" aria-hidden="true" />
                <CountBadge count={unreadNotifications} />
              </button>
            ) : null}

            <ThemeToggle />

            {user ? (
              <ProfileMenu user={user} />
            ) : (
              <Link href="/giris" className={cn(buttonVariants({ size: "sm" }), "h-11 px-4")}>
                Giriş
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}

            <Button
              variant="outline"
              size="icon"
              className="md:hidden"
              aria-label="Menüyü aç"
              aria-haspopup="dialog"
              data-tour="menu"
              onClick={onOpenMenu}
            >
              <Menu aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
