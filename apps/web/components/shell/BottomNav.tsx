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

export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press-flat relative flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <span aria-hidden="true" className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary" />
              ) : null}
              <Icon
                className={cn("size-[1.2rem]", active && "text-primary")}
                strokeWidth={active ? 2.3 : 1.8}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "max-w-full truncate px-0.5 text-[0.65rem] tracking-[0.01em]",
                  active ? "font-semibold" : "font-medium",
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
