"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LogIn, MessageCircle, MessagesSquare, Settings, User, UserPlus, type LucideIcon } from "lucide-react";
import { TAB_ITEMS, type TabIcon } from "@/lib/core/routes";
import { cn } from "@/lib/core/cn";

const ICONS: Record<TabIcon, LucideIcon> = {
  home: Home,
  community: MessagesSquare,
  messages: MessageCircle,
  profile: User,
  settings: Settings,
};

/** Girişsiz ziyaretçi için alt çubuk: profil/ayarlar yerine giriş ve kayıt. */
const GUEST_ITEMS = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/giris", label: "Giriş", icon: LogIn },
  { href: "/kayit", label: "Kayıt", icon: UserPlus },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Alt çubuk (yalnızca mobil): yüzen cam kapsül.
 * Girişli kullanıcıda profil/ayarlar, girişsizde giriş/kayıt görünür.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 md:hidden"
    >
      <div className="pointer-events-auto mx-auto mb-2 w-[min(28rem,calc(100%-1rem))] px-1">
        <ul className="glass flex items-stretch gap-0.5 rounded-full border p-1.5 shadow-float">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[0.65rem] font-semibold",
                    "transition-colors",
                    active ? "bg-accent-soft text-accent" : "text-muted active:bg-surface-2",
                  )}
                >
                  <Icon className="size-[1.35rem]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
