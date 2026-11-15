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
 * Alt çubuk (yalnızca mobil).
 *
 * Yüzen kapsül yerine ekranın altına oturan düz çubuk: içeriği kapatmaz, başparmak
 * menzilinde kalır ve etiketler her zaman görünür — simge tahmini gerekmez.
 * Etkin sekme renk + üstteki ince çizgiyle işaretlenir.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--glass-bg)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-[var(--tabbar-h)] flex-col items-center justify-center gap-1 text-[0.68rem] font-medium",
                  "transition-colors active:bg-surface-2",
                  active ? "text-accent" : "text-muted-foreground",
                )}
              >
                {active ? (
                  <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent" aria-hidden="true" />
                ) : null}
                <Icon className="size-[1.3rem]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
