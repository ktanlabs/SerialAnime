"use client";

import Link from "next/link";
import { Bell, Mail, Menu, Search } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/core/cn";

interface TopNavProps {
  hidden: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-sakura px-1 text-[10px] font-bold leading-4 text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

export function TopNav({
  hidden,
  unreadNotifications,
  unreadMessages,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  return (
    <header
      className={cn(
        "safe-top fixed inset-x-0 top-0 z-40 border-b border-line bg-bg",
        "transition-transform duration-200 ease-out will-change-transform",
        hidden && "-translate-y-full",
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between pl-4 pr-1">
        <Link href="/" className="flex items-center gap-2 rounded-md" aria-label="SerialAnime ana sayfa">
          <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--accent)" />
            <path
              d="M8 9.5A2.5 2.5 0 0 1 10.5 7h11A2.5 2.5 0 0 1 24 9.5v8a2.5 2.5 0 0 1-2.5 2.5H15l-4.5 4v-4h0A2.5 2.5 0 0 1 8 17.5z"
              fill="var(--accent-fg)"
            />
            <path d="M14 11.2v5.6l4.6-2.8z" fill="var(--accent)" />
          </svg>
          <span className="font-display text-xl font-bold tracking-tight">SerialAnime</span>
        </Link>

        <div className="flex items-center">
          <IconButton label="Ara" onClick={onOpenSearch}>
            <Search className="size-6" aria-hidden="true" />
          </IconButton>

          <Link
            href="/mesajlar"
            aria-label={withCount("Mesajlar", unreadMessages)}
            className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-surface-2 active:bg-surface-2"
          >
            <Mail className="size-6" aria-hidden="true" />
            <Badge count={unreadMessages} />
          </Link>

          <IconButton
            label={withCount("Bildirimler", unreadNotifications)}
            aria-haspopup="dialog"
            onClick={onOpenNotifications}
          >
            <Bell className="size-6" aria-hidden="true" />
            <Badge count={unreadNotifications} />
          </IconButton>

          <IconButton label="Menüyü aç" aria-haspopup="dialog" onClick={onOpenMenu}>
            <Menu className="size-6" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
