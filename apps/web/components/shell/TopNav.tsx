"use client";

import Link from "next/link";
import { Bell, Menu, Search } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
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

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-sakura px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-[var(--glass-bg)]"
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
 * Mobil/tablet: marka, arama, bildirim, menü — dört hedef, tekrar yok.
 * Masaüstünde gezinme yan menüye taşındığı için çubuk yalnızca arama ve bildirimi taşır.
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
      <div className="flex h-[var(--header-h)] w-full items-center gap-1 px-3 sm:px-6">
        <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-[var(--radius-field)] lg:hidden">
          <BrandLockup compact />
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Ara"
            data-tour="search"
            className={cn(
              "flex h-9 items-center gap-2 rounded-[var(--radius-field)] px-2.5 text-muted-foreground",
              "transition-colors hover:bg-surface-2 hover:text-fg",
              "lg:w-80 lg:justify-start lg:border lg:border-line lg:bg-surface lg:px-3",
            )}
          >
            <Search className="size-[1.05rem] shrink-0" aria-hidden="true" />
            <span className="hidden text-sm lg:block">Anime, kullanıcı veya gönderi ara</span>
            <kbd className="ml-auto hidden shrink-0 rounded border border-line px-1.5 py-0.5 font-sans text-[0.65rem] font-medium text-muted-foreground lg:block">
              /
            </kbd>
          </button>

          {user ? (
            <IconButton
              label={withCount("Bildirimler", unreadNotifications)}
              aria-haspopup="dialog"
              data-tour="notifications"
              onClick={onOpenNotifications}
              className="size-9 rounded-[var(--radius-field)] text-muted-foreground hover:text-fg"
            >
              <Bell className="size-[1.05rem]" aria-hidden="true" />
              <Badge count={unreadNotifications} />
            </IconButton>
          ) : null}

          <IconButton
            label="Menüyü aç"
            aria-haspopup="dialog"
            data-tour="menu"
            onClick={onOpenMenu}
            className="size-9 rounded-[var(--radius-field)] text-muted-foreground hover:text-fg lg:hidden"
          >
            <Menu className="size-[1.15rem]" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
