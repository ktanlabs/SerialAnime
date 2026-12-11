"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl md:hidden"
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
                "press-flat relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors",
                active ? "bg-primary/12 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-5" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
              <span className="max-w-full truncate px-1 text-[0.6875rem] font-semibold tracking-[0.01em]">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
