"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Compass,
  Home,
  ListVideo,
  MessageCircle,
  MessagesSquare,
  MoreHorizontal,
  Settings,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";
import { FEATURES } from "@serialanime/shared";
import { BrandLockup } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

interface SideNavUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

interface SideNavProps {
  user?: SideNavUser | null;
  unreadNotifications?: number;
  unreadMessages?: number;
  onOpenMenu: () => void;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

const PRIMARY: readonly NavItem[] = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/anime", label: "Animeler", icon: Compass },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-9 items-center gap-2.5 rounded-[var(--radius-field)] px-2.5 text-sm transition-colors",
        active
          ? "bg-surface-2 font-semibold text-fg"
          : "font-medium text-muted-foreground hover:bg-surface-2/70 hover:text-fg",
      )}
    >
      <Icon
        className={cn("size-[1.05rem] shrink-0", active ? "text-accent" : "text-muted-foreground group-hover:text-fg")}
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge && item.badge > 0 ? (
        <span className="shrink-0 rounded-full bg-accent px-1.5 text-[0.65rem] font-semibold leading-4 text-accent-fg tabular-nums">
          {item.badge > 99 ? "99+" : item.badge}
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Masaüstü yan menüsü (lg+).
 *
 * Gezinmenin tek kaynağıdır: üst çubuk yalnızca arama ve bildirim taşır, böylece
 * aynı hedef iki yerde görünmez. Bölümler önem sırasına göre gruplanır; hesap
 * eylemleri en altta kullanıcı satırıyla birlikte durur.
 */
export function SideNav({ user, unreadNotifications = 0, unreadMessages = 0, onOpenMenu }: SideNavProps) {
  const pathname = usePathname();

  const library: NavItem[] = [
    { href: "/listelerim", label: "Listelerim", icon: ListVideo },
    { href: "/gorevler", label: "Görevler", icon: Trophy },
    { href: "/wrapped", label: "Wrapped", icon: Sparkles },
    ...(FEATURES.xpMarket ? [{ href: "/market", label: "Market", icon: ShoppingBag }] : []),
  ];

  const account: NavItem[] = [
    { href: "/mesajlar", label: "Mesajlar", icon: MessageCircle, badge: unreadMessages },
    { href: "/bildirimler", label: "Bildirimler", icon: Bell, badge: unreadNotifications },
    { href: "/profil", label: "Profil", icon: User },
    { href: "/ayarlar", label: "Ayarlar", icon: Settings },
  ];

  return (
    <aside
      aria-label="Yan menü"
      className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex"
    >
      <div className="flex h-[var(--header-h)] shrink-0 items-center border-b border-line px-4">
        <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-[var(--radius-field)]">
          <BrandLockup compact />
        </Link>
      </div>

      <nav aria-label="Ana gezinme" className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-0.5">
          {PRIMARY.map((item) => (
            <li key={item.href}>
              <NavLink item={item} active={isActive(pathname, item.href)} />
            </li>
          ))}
        </ul>

        <div>
          <p className="px-2.5 pb-1.5 text-[0.7rem] font-medium text-muted-foreground">Kütüphane</p>
          <ul className="flex flex-col gap-0.5">
            {library.map((item) => (
              <li key={item.href}>
                <NavLink item={item} active={isActive(pathname, item.href)} />
              </li>
            ))}
          </ul>
        </div>

        {user ? (
          <div>
            <p className="px-2.5 pb-1.5 text-[0.7rem] font-medium text-muted-foreground">Hesap</p>
            <ul className="flex flex-col gap-0.5">
              {account.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} active={isActive(pathname, item.href)} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex h-9 w-full items-center gap-2.5 rounded-[var(--radius-field)] px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <MoreHorizontal className="size-[1.05rem]" aria-hidden="true" />
          Tüm bağlantılar
        </button>

        {user ? (
          <Link
            href="/profil"
            className="mt-1 flex items-center gap-2.5 rounded-[var(--radius-field)] p-2 transition-colors hover:bg-surface-2"
          >
            <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
              {user.image ? (
                <Image src={user.image} alt="" fill unoptimized sizes="32px" className="object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center text-xs font-semibold text-muted-foreground">
                  {(user.username ?? user.name).slice(0, 1).toUpperCase()}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold leading-tight">{user.name}</span>
              {user.username ? (
                <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
              ) : null}
            </span>
          </Link>
        ) : (
          <div className="mt-2 flex flex-col gap-1.5">
            <Link
              href="/giris"
              className="flex h-9 items-center justify-center rounded-[var(--radius-field)] bg-accent text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
            >
              Giriş yap
            </Link>
            <Link
              href="/kayit"
              className="flex h-9 items-center justify-center rounded-[var(--radius-field)] border border-line text-sm font-medium text-fg transition-colors hover:bg-surface-2"
            >
              Hesap oluştur
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
