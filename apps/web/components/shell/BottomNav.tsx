"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessagesSquare, Settings, User, type LucideIcon } from "lucide-react";
import { TAB_ITEMS, type TabIcon } from "@/lib/core/routes";
import { cn } from "@/lib/core/cn";

const ICONS: Record<TabIcon, LucideIcon> = {
  home: Home,
  community: MessagesSquare,
  profile: User,
  settings: Settings,
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Ana gezinme"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg"
    >
      <ul className="mx-auto flex h-16 w-full max-w-3xl items-stretch px-2">
        {TAB_ITEMS.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium"
              >
                <span
                  className={cn(
                    "grid h-8 w-14 place-items-center rounded-full transition-colors",
                    active ? "bg-accent-soft text-accent" : "text-muted",
                  )}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className={active ? "text-fg" : "text-muted"}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
