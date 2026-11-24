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
 * Alt çubuk (yalnızca mobil) — yüzen kapsül.
 *
 * Ekranın altından bir miktar yukarıda duran cam kapsül; etkin sekme dolu bir
 * daire içinde vurgu rengiyle işaretlenir. Etiket her zaman görünür, dokunma
 * hedefi sekmenin tamamıdır (≥ 44 px). İçerik çubuğun altına girmez.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const items = signedIn ? TAB_ITEMS.map((item) => ({ ...item, icon: ICONS[item.icon] })) : GUEST_ITEMS;

  return (
    <nav
      aria-label="Ana gezinme"
      data-tour="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] lg:hidden"
    >
      <div className="mx-auto max-w-md rounded-[1.75rem] border border-foreground/10 bg-[color-mix(in_oklab,var(--background)_82%,transparent)] px-1.5 shadow-[0_18px_48px_-18px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
        <ul className="flex items-stretch">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press relative flex h-16 flex-col items-center justify-center gap-1 rounded-[1.25rem] text-[0.6rem] font-semibold",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-8 place-items-center rounded-full transition-colors duration-200",
                      active ? "aurora-bg text-[#0b0b12] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.9)]" : "bg-transparent",
                    )}
                  >
                    <Icon className="size-[1.15rem]" strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
