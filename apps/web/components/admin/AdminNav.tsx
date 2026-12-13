"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, FileClock, Gauge, LayoutGrid, Radar, ShieldAlert, SlidersHorizontal, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";

/**
 * Bölüm simgeleri ada göre çözülür: simge bileşeni sunucudan istemciye prop olarak
 * geçirilemediği için (serileştirilemez) yalnızca anahtar taşınır.
 */
export type AdminNavIcon =
  | "overview"
  | "reports"
  | "users"
  | "content"
  | "sources"
  | "providers"
  | "economy"
  | "audit";

const ICONS: Record<AdminNavIcon, LucideIcon> = {
  overview: Gauge,
  reports: ShieldAlert,
  users: Users,
  content: LayoutGrid,
  sources: Radar,
  providers: SlidersHorizontal,
  economy: Coins,
  audit: FileClock,
};

export interface AdminNavItem {
  href: string;
  label: string;
  icon: AdminNavIcon;
  /** Sayaç/rozet (ör. bekleyen rapor sayısı). */
  badge?: number | null;
}

/** Yönetim paneli bölüm gezintisi: mobilde yatay kaydırma, geniş ekranda dikey liste. */
export function AdminNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Yönetim bölümleri" className="no-scrollbar flex gap-1.5 overflow-x-auto lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
      {items.map((item) => {
        const active = item.href === "/moderasyon" ? pathname === "/moderasyon" : pathname.startsWith(item.href);
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2 rounded-control px-3.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring lg:h-11 lg:rounded-control lg:px-3",
              active
                ? "border-l-2 border-l-primary bg-card text-foreground shadow-key"
                : "border-l-2 border-l-transparent text-muted-foreground hover:bg-accent hover:text-foreground lg:bg-transparent",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{item.label}</span>
            {typeof item.badge === "number" && item.badge > 0 ? (
              <span
                className={cn(
                  "ml-auto rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold tabular-nums",
                  active ? "bg-foreground/10 text-foreground" : "bg-destructive/15 text-destructive",
                )}
              >
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
