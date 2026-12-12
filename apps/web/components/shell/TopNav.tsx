"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Bell, Menu, MessageCircle, Search } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { ProfileMenu } from "@/components/shell/ProfileMenu";
import { RouteProgress } from "@/components/shell/RouteProgress";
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
  /** Geriye dönük uyum: çubuk artık her zaman görünür. */
  hidden?: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  user?: TopNavUser | null;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

/**
 * Gezinme yolları — tek satır, kapsül içinde.
 */
const ROUTES = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/anime", label: "Anime" },
  { href: "/takvim", label: "Takvim" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/listelerim", label: "Listelerim", signedInOnly: true },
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
 * Üst çubuk — her zaman yüzen cam kapsül.
 *
 * Mobilde markanın yanında gerçek bir arama kutusu durur; yazıp Enter'a
 * basınca `/ara` sayfası açılır. Masaüstünde geniş arama alanı katmanı açar.
 * İlerleme çubuğu kapsülün alt kenarına bağlıdır.
 */
export function TopNav({
  unreadNotifications,
  unreadMessages,
  user,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [term, setTerm] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Girişsiz ziyaretçiye yalnızca herkese açık yollar gösterilir.
  const routes = ROUTES.filter((route) => user || !("signedInOnly" in route));

  // Geçerli yol kapsülde işaretlenir; alt sayfalar üst yolun altında sayılır.
  const active =
    routes.find(
      (route) => route.href !== "/" && (pathname === route.href || pathname.startsWith(`${route.href}/`)),
    )?.href ?? (pathname === "/" ? "/" : null);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = term.trim();
    router.push(query ? `/ara?q=${encodeURIComponent(query)}` : "/ara");
  }

  return (
    <header className="pointer-events-none sticky top-0 z-40 flex justify-center px-2 pt-2 sm:px-3">
      <div
        id="header"
        className={cn(
          "pointer-events-auto relative w-full max-w-5xl rounded-2xl border border-border bg-background/85 shadow-surface backdrop-blur-xl transition-all duration-300 ease-out",
          scrolled ? "px-2" : "px-2.5 sm:px-4",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-1.5 transition-[height] duration-300 sm:gap-2.5",
            scrolled ? "h-12" : "h-14 sm:h-16",
          )}
        >
          <Link
            href="/"
            aria-label="SerialAnime ana sayfa"
            className="press-flat flex h-10 shrink-0 items-center rounded-control pr-1 outline-none focus-visible:ring-[3px] focus-visible:ring-halo"
          >
            <BrandLockup compact />
          </Link>

          {/* Mobil arama kutusu: buton değil, gerçek alan. */}
          <form onSubmit={submitSearch} role="search" className="min-w-0 flex-1 md:hidden">
            <label className="relative flex items-center">
              <span className="sr-only">Anime ara</span>
              <Search
                className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Anime ara"
                autoComplete="off"
                enterKeyHint="search"
                className="h-9 w-full rounded-full border border-border bg-secondary/60 pl-9 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring sm:text-sm"
              />
            </label>
          </form>

          <div className="hidden min-w-0 flex-1 justify-center md:flex">
            <Segmented value={active} tone="header">
              {routes.map((route) => (
                <SegmentedItem key={route.href} value={route.href} href={route.href} className="text-sm tracking-tight">
                  {route.label}
                </SegmentedItem>
              ))}
            </Segmented>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* Masaüstünde arama kapsülü: gömük alan görünümü, tıklayınca katman açılır. */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Ara"
              data-tour="search"
              className="field press-flat hidden h-10 items-center gap-2 px-3.5 text-sm text-muted-foreground md:flex md:w-52 lg:w-60"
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
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative hidden md:inline-flex")}
              >
                <MessageCircle aria-hidden="true" />
                <CountBadge count={unreadMessages} />
              </Link>
            ) : null}

            {user ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={withCount("Bildirimler", unreadNotifications)}
                aria-haspopup="dialog"
                data-tour="notifications"
                onClick={onOpenNotifications}
                className="relative"
              >
                <Bell aria-hidden="true" />
                <CountBadge count={unreadNotifications} />
              </Button>
            ) : null}

            <ThemeToggle className="hidden md:inline-flex" />

            {user ? (
              <div className="hidden md:block">
                <ProfileMenu user={user} />
              </div>
            ) : (
              <Link href="/giris" className={cn(buttonVariants({ size: "sm" }), "hidden h-10 px-4 md:inline-flex")}>
                Giriş
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}

            <Button
              variant="ghost"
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

        <RouteProgress />
      </div>
    </header>
  );
}
