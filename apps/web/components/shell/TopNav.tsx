"use client";

import Link from "next/link";
import { Bell, Menu, Search } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

export interface TopNavUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

interface TopNavProps {
  hidden: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  user?: TopNavUser | null;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-sakura px-1 text-[10px] font-semibold leading-4 text-sakura-foreground ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

/**
 * Üst çubuk.
 *
 * Mobil: marka, arama, bildirim, menü — dört hedef, tekrar yok, hepsi 40 px.
 * Masaüstü: gezinme yan menüde olduğu için çubuk yalnızca arama ve bildirimi taşır.
 * Aşağı kaydırınca gizlenir, yukarı kaydırınca geri gelir.
 */
export function TopNav({
  hidden,
  unreadNotifications,
  user,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  return (
    <header
      className={cn(
        "safe-top glass fixed inset-x-0 top-0 z-40 border-b lg:left-60",
        "transition-transform duration-200 ease-out will-change-transform",
        hidden && "-translate-y-[130%]",
      )}
    >
      <div className="flex h-[var(--header-h)] w-full items-center gap-1.5 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="press -ml-1 rounded-lg px-1 py-1 lg:hidden"
        >
          <BrandLockup compact />
        </Link>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Ara"
            data-tour="search"
            className={cn(
              "press flex size-10 items-center justify-center rounded-lg text-muted-foreground",
              "hover:bg-muted hover:text-foreground",
              "lg:h-10 lg:w-80 lg:justify-start lg:gap-2 lg:border lg:border-input lg:bg-background lg:px-3",
            )}
          >
            <Search className="size-[1.05rem] shrink-0" aria-hidden="true" />
            <span className="hidden text-sm lg:block">Anime, kullanıcı veya gönderi ara</span>
            <kbd className="ml-auto hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[0.65rem] font-medium text-muted-foreground lg:block">
              /
            </kbd>
          </button>

          {user ? (
            <button
              type="button"
              aria-label={withCount("Bildirimler", unreadNotifications)}
              aria-haspopup="dialog"
              data-tour="notifications"
              onClick={onOpenNotifications}
              className="press relative grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Bell className="size-[1.05rem]" aria-hidden="true" />
              <CountBadge count={unreadNotifications} />
            </button>
          ) : null}

          <button
            type="button"
            aria-label="Menüyü aç"
            aria-haspopup="dialog"
            data-tour="menu"
            onClick={onOpenMenu}
            className="press grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
          >
            <Menu className="size-[1.15rem]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
