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
 * Alt çubuk (yalnızca mobil) — her zaman yüzen kapsül.
 *
 * Etkin sekme: simge yumuşak bir kapsül içine alınır ve marka rengine döner.
 * Etiket normal ağırlıkta kalır; böylece çubuk sakin görünür.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch gap-0.5 rounded-surface border border-border bg-background/90 p-1 shadow-surface backdrop-blur-xl">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press-flat relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-control py-1.5 transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "grid h-6 w-11 place-items-center rounded-md transition-colors",
                  active && "bg-primary/12",
                )}
              >
                <Icon
                  className="size-[1.15rem]"
                  strokeWidth={active ? 2.4 : 1.9}
                  aria-hidden="true"
                />
              </span>
              <span
                className={cn(
                  "max-w-full truncate px-0.5 text-[0.625rem] tracking-[0.01em]",
                  active ? "font-bold" : "font-semibold",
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
