"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, MessageCircle, Search, Sparkles } from "lucide-react";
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

const DESKTOP_LINKS = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/anime", label: "Animeler" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/takvim", label: "Takvim" },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-sakura px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-[var(--glass-bg)]"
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
 * Mobilde yalnızca üç eylem kalır (ara, bildirim, menü): mesajlar ve profil alt çubukta,
 * yani aynı hedef iki kez görünmez. Masaüstünde gezinme bağlantıları ve hesap eylemleri açılır.
 * Aşağı kaydırınca gizlenir, yukarı kaydırınca geri gelir.
 */
export function TopNav({
  hidden,
  unreadNotifications,
  unreadMessages,
  user,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  const pathname = usePathname();

  return (
    <header
      className={cn(
        "safe-top glass fixed inset-x-0 top-0 z-40 border-b",
        "transition-transform duration-300 ease-out will-change-transform",
        hidden && "-translate-y-[130%]",
      )}
    >
      <div className="mx-auto flex h-[var(--header-h)] w-full max-w-6xl items-center gap-1 px-3 sm:gap-3 sm:px-5">
        <Link href="/" aria-label="SerialAnime ana sayfa" className="flex shrink-0 items-center rounded-lg py-1 pr-1">
          <BrandLockup compact />
        </Link>

        <nav aria-label="Ana gezinme" className="ml-3 hidden items-center gap-1 md:flex">
          {DESKTOP_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center rounded-[var(--radius-field)] px-3 text-sm font-medium transition-colors",
                  active ? "text-fg" : "text-muted hover:text-fg",
                )}
              >
                {link.label}
                {active ? (
                  <span className="absolute inset-x-3 -bottom-[0.45rem] h-0.5 rounded-full bg-accent" aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Ara"
            data-tour="search"
            className={cn(
              "flex h-10 items-center gap-2 rounded-[var(--radius-field)] px-2.5 text-muted",
              "transition-colors hover:bg-surface-2 hover:text-fg sm:px-3",
            )}
          >
            <Search className="size-[1.15rem]" aria-hidden="true" />
            <span className="hidden text-sm font-medium lg:block">Ara</span>
            <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 font-sans text-[0.65rem] font-semibold text-muted lg:block">
              /
            </kbd>
          </button>

          <Link
            href="/gorevler"
            aria-label="Günlük görevler"
            data-tour="tasks"
            className="hidden size-11 place-items-center rounded-[var(--radius-field)] text-muted transition-colors hover:bg-surface-2 hover:text-fg sm:grid"
          >
            <Sparkles className="size-[1.2rem]" aria-hidden="true" />
          </Link>

          {user ? (
            <IconButton
              label={withCount("Bildirimler", unreadNotifications)}
              aria-haspopup="dialog"
              data-tour="notifications"
              onClick={onOpenNotifications}
              className="rounded-[var(--radius-field)] text-muted hover:text-fg"
            >
              <Bell className="size-[1.2rem]" aria-hidden="true" />
              <Badge count={unreadNotifications} />
            </IconButton>
          ) : null}

          {/* Mesajlar alt çubukta; burada yalnızca masaüstünde gösterilir. */}
          {user ? (
            <Link
              href="/mesajlar"
              aria-label={withCount("Mesajlar", unreadMessages)}
              className="relative hidden size-11 place-items-center rounded-[var(--radius-field)] text-muted transition-colors hover:bg-surface-2 hover:text-fg md:grid"
            >
              <MessageCircle className="size-[1.2rem]" aria-hidden="true" />
              <Badge count={unreadMessages} />
            </Link>
          ) : null}

          {user ? (
            <Link
              href="/profil"
              aria-label={`Profil: ${user.name}`}
              data-tour="profile"
              className="relative ml-0.5 hidden size-8 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line transition-shadow hover:ring-accent md:block"
            >
              {user.image ? (
                <Image src={user.image} alt="" fill unoptimized sizes="32px" className="object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center text-xs font-bold text-muted">
                  {(user.username ?? user.name).slice(0, 1).toUpperCase()}
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/giris"
              className="ml-1 hidden h-9 items-center rounded-[var(--radius-field)] bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover sm:flex"
            >
              Giriş yap
            </Link>
          )}

          <IconButton
            label="Menüyü aç"
            aria-haspopup="dialog"
            data-tour="menu"
            onClick={onOpenMenu}
            className="rounded-[var(--radius-field)] text-muted hover:text-fg"
          >
            <Menu className="size-[1.25rem]" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
