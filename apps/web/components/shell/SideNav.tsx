"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  CalendarDays,
  Compass,
  Crown,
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
import { FEATURES, SEASON_LABELS, currentSeason } from "@serialanime/shared";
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
        "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
        active
          ? "bg-muted font-semibold text-foreground"
          : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground",
      )}
    >
      <Icon
        className={cn("size-[1.05rem] shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")}
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge && item.badge > 0 ? (
        <span className="shrink-0 rounded-full bg-primary px-1.5 text-[0.65rem] font-semibold leading-4 text-primary-foreground tabular-nums">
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
  // Yan menünün altındaki sezon kısayolu gerçek veriden gelir: sunucu ve istemci aynı
  // mevsimi hesaplar (sınır geçişi dışında aynı sonuç).
  const season = currentSeason(new Date());
  const seasonLabel = `${SEASON_LABELS[season.season] ?? ""} ${season.year}`.trim();

  const library: NavItem[] = [
    { href: "/listelerim", label: "Listelerim", icon: ListVideo },
    { href: "/gorevler", label: "Görevler", icon: Trophy },
    { href: "/basarimlar", label: "Başarımlar", icon: Award },
    { href: "/liderlik", label: "Liderlik", icon: Crown },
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
      className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-card lg:flex"
    >
      <div className="flex h-[var(--header-h)] shrink-0 items-center border-b border-border px-4">
        <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-lg">
          <BrandLockup compact />
        </Link>
      </div>

      <nav
        aria-label="Ana gezinme"
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 py-4"
      >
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

        {/* Uzun ekranda menünün ortasında kalan boşluk, gerçek bir hedefle doldurulur:
            mevcut sezonun rafı. Doku/kart değil, ince kurallı tek satırlık künye. */}
        <div className="mt-auto pt-4">
          <Link
            href={`/anime?sezon=${season.season}&yil=${season.year}`}
            className="press block rounded-lg border border-border p-3 transition-colors hover:border-input"
          >
            <span className="block text-[0.7rem] font-medium text-muted-foreground">Bu sezon</span>
            <span className="mt-0.5 block text-sm font-semibold text-foreground">{seasonLabel}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Sezonun animelerine git</span>
          </Link>
        </div>
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <MoreHorizontal className="size-[1.05rem]" aria-hidden="true" />
          Tüm bağlantılar
        </button>

        {user ? (
          <Link
            href="/profil"
            className="mt-1 flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-muted"
          >
            <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-muted ring-1 ring-border">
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
              className="flex h-9 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Giriş yap
            </Link>
            <Link
              href="/kayit"
              className="flex h-9 items-center justify-center rounded-lg border border-border text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Hesap oluştur
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
