"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Compass,
  Home,
  LogIn,
  MessagesSquare,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
import { TAB_ITEMS, type TabIcon } from "@/lib/core/routes";
import { cn } from "@/lib/core/cn";

const ICONS: Record<TabIcon, LucideIcon> = {
  home: Home,
  explore: Compass,
  calendar: CalendarDays,
  community: MessagesSquare,
  profile: User,
};

/** Girişsiz ziyaretçi için alt çubuk. */
const GUEST_ITEMS = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/anime", label: "Keşfet", icon: Search },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/giris", label: "Giriş", icon: LogIn },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Alt çubuk (yalnızca mobil) — fotoğraftaki tam genişlik çubuk.
 *
 * Çubuk ekranın kenarına oturur, üstünde ince bir çizgi vardır. Etkin sekme
 * yumuşak vurgu kapsülü ve vurgu rengiyle işaretlenir; diğerleri sakin kalır.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom,0px)] transition-all duration-300 ease-out md:hidden",
        scrolled
          ? "mx-2 mb-2 rounded-2xl border border-border bg-background/90 shadow-surface backdrop-blur-xl"
          : "border-t border-border bg-background/95 backdrop-blur-xl",
      )}
    >
      <div className="mx-auto flex max-w-lg items-stretch px-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press-flat relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-200",
                scrolled ? "h-12" : "h-14",
                active ? "bg-primary/12 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon
                className={cn("transition-all duration-200", scrolled ? "size-[1.15rem]" : "size-5")}
                strokeWidth={active ? 2.3 : 1.9}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "max-w-full truncate px-1 font-semibold tracking-[0.01em] transition-all duration-200",
                  scrolled ? "text-[0.625rem]" : "text-[0.6875rem]",
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
