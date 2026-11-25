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

/**
 * Girişsiz ziyaretçi için alt çubuk. Kayıt düğmesi çubukta yer kaplamıyor:
 * giriş ekranının kendi birincil eylemi var.
 */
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
 * Alt çubuk (yalnızca mobil) — yüzen cam kapsül.
 *
 * Sade dil: beş eşit sekme, ince simge ve 9 px etiket. Etkin sekme dolu bir
 * vurgu kapsülüne oturur; ikon ve etiket aynı renkle işaretlenir. Dokunma
 * hedefi sekmenin tamamıdır (44 px). İçerik çubuğun altına girmez.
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
      <div className="mx-auto flex max-w-sm items-center gap-0.5 rounded-full border border-foreground/10 bg-[color-mix(in_oklab,var(--background)_86%,transparent)] p-1.5 shadow-[0_18px_44px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press relative flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full",
                active ? "bg-foreground/[0.09] text-foreground" : "text-muted-foreground",
              )}
            >
              <Icon className="size-[1.05rem]" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
              <span className="max-w-full truncate px-1 text-[0.5625rem] font-semibold tracking-[0.01em]">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
