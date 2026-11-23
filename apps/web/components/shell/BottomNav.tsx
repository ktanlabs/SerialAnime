"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LogIn,
  MessageCircle,
  MessagesSquare,
  Search,
  Settings,
  User,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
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
  { href: "/anime", label: "Keşfet", icon: Search },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/giris", label: "Giriş", icon: LogIn },
  { href: "/kayit", label: "Kayıt", icon: UserPlus },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Alt çubuk (yalnızca mobil) — yayın platformu dili.
 *
 * Ekranın altına oturan cam çubuk; etkin sekme dolu simge, kısa vurgu çizgisi ve
 * vurgu rengiyle işaretlenir. Etiket her zaman görünür, dokunma hedefi çubuğun
 * tamamıdır (≥ 44 px). İçerik çubuğun altına girmez: gövde alt boşluğu kabukta.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="glass-bar safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/5 lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch px-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press relative flex h-[var(--tabbar-h)] flex-col items-center justify-center gap-[3px] text-[0.63rem] font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 h-[2px] w-6 rounded-full transition-opacity",
                    active ? "bg-primary opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  className={cn("size-[1.35rem] transition-transform", active && "-translate-y-px")}
                  strokeWidth={active ? 2.4 : 1.7}
                  aria-hidden="true"
                />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
