"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bug,
  ChevronRight,
  Coins,
  Command,
  Database,
  ExternalLink,
  FileClock,
  Flag,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  Menu,
  MessagesSquare,
  Newspaper,
  Radar,
  Rocket,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ToggleLeft,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";

export type AdminIconKey =
  | "overview"
  | "settings"
  | "reports"
  | "community"
  | "users"
  | "roles"
  | "catalog"
  | "blog"
  | "announcements"
  | "releases"
  | "sources"
  | "providers"
  | "economy"
  | "flags"
  | "audit";

const ICONS: Record<AdminIconKey, LucideIcon> = {
  overview: LayoutDashboard,
  settings: Settings,
  reports: ShieldAlert,
  community: MessagesSquare,
  users: Users,
  roles: KeyRound,
  catalog: BookOpen,
  blog: Newspaper,
  announcements: Megaphone,
  releases: Rocket,
  sources: Radar,
  providers: SlidersHorizontal,
  economy: Coins,
  flags: ToggleLeft,
  audit: FileClock,
};

export interface AdminNavEntry {
  href: string;
  label: string;
  icon: AdminIconKey;
  description?: string;
  badge?: number | null;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavEntry[];
}

export interface AdminShellUser {
  name: string;
  username: string | null;
  email: string | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}

export function AdminShell({
  user,
  groups,
  children,
}: {
  user: AdminShellUser;
  groups: AdminNavGroup[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const paletteInput = useRef<HTMLInputElement>(null);

  const flatItems = useMemo(() => groups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))), [groups]);

  const activeItem =
    flatItems.find((item) => (item.href === "/moderasyon" ? pathname === "/moderasyon" : pathname === item.href || pathname.startsWith(`${item.href}/`))) ??
    flatItems[0];

  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("tr-TR");
    if (!term) return flatItems;
    return flatItems.filter(
      (item) =>
        item.label.toLocaleLowerCase("tr-TR").includes(term) ||
        (item.description ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
        item.group.toLocaleLowerCase("tr-TR").includes(term),
    );
  }, [flatItems, query]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setQuery("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      const timer = window.setTimeout(() => paletteInput.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [paletteOpen]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-5 pt-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_24px_-10px_var(--primary)]">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-tight tracking-[-0.01em] text-white">SerialAnime</p>
          <p className="mt-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-white/45">Yönetim Merkezi</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="grid size-9 place-items-center rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Menüyü kapat"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav aria-label="Yönetim gezintisi" className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="px-3 pb-1.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/35">{group.label}</p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = item.href === "/moderasyon" ? pathname === "/moderasyon" : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group relative flex h-10 items-center gap-2.5 rounded-xl px-3 text-[0.83rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                        active ? "bg-white/[0.09] text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.08)]" : "text-white/55 hover:bg-white/[0.05] hover:text-white/90",
                      )}
                    >
                      {active ? <span className="absolute left-0 top-2 h-6 w-[3px] rounded-r-full bg-primary" aria-hidden="true" /> : null}
                      <Icon className={cn("size-4 shrink-0 transition-colors", active ? "text-primary" : "text-white/35 group-hover:text-white/70")} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {typeof item.badge === "number" && item.badge > 0 ? (
                        <span className="rounded-md bg-destructive/90 px-1.5 py-0.5 text-[0.62rem] font-bold leading-none tabular-nums text-white">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.08] p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-xs font-bold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8rem] font-semibold text-white">{user.name}</p>
            <p className="truncate text-[0.68rem] text-white/40">{user.username ? `@${user.username}` : user.email ?? "Yönetici"}</p>
          </div>
        </div>
        <Link
          href="/"
          className="mt-2 flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white/50 transition hover:bg-white/[0.05] hover:text-white"
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
          Siteye dön
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[oklch(0.975_0.002_286)] dark:bg-background">
      {/* Masaüstü sabit kenar çubuğu */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[16.5rem] bg-[oklch(0.145_0.018_282)] lg:block">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,oklch(0.45_0.16_var(--accent-h)_/_0.18),transparent_60%)]" aria-hidden="true" />
        <div className="relative h-full">{sidebar}</div>
      </aside>

      {/* Mobil kenar çubuğu */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Menüyü kapat"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-sheet-in absolute inset-y-0 left-0 w-[17rem] max-w-[86vw] bg-[oklch(0.145_0.018_282)] shadow-float">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[16.5rem]">
        {/* Üst şerit */}
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground lg:hidden"
              aria-label="Menüyü aç"
            >
              <Menu className="size-4" />
            </button>
            <nav aria-label="Sayfa konumu" className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
              <span className="hidden text-muted-foreground sm:inline">Yönetim</span>
              <ChevronRight className="hidden size-3.5 text-muted-foreground/50 sm:block" aria-hidden="true" />
              <span className="truncate font-semibold text-foreground">{activeItem?.label ?? "Genel bakış"}</span>
            </nav>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground shadow-sm transition hover:text-foreground"
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Hızlı ara</span>
              <kbd className="hidden items-center gap-0.5 rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[0.62rem] text-muted-foreground md:inline-flex">
                <Command className="size-2.5" aria-hidden="true" />K
              </kbd>
            </button>
            <Link
              href="/"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-sm transition hover:bg-accent sm:inline-flex"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Siteyi gör
            </Link>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/12 text-xs font-bold text-primary">
              {initials(user.name)}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[90rem] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
          <div className="page-enter">{children}</div>
        </main>
      </div>

      {/* Komut paleti */}
      {paletteOpen ? (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
          <button
            type="button"
            aria-label="Aramayı kapat"
            className="animate-fade-in absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setPaletteOpen(false);
              setQuery("");
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Yönetim araması"
            className="animate-menu-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-float"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                ref={paletteInput}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Sayfa veya araç ara…"
                aria-label="Sayfa ara"
                className="h-13 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/60"
              />
              <kbd className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[0.62rem] text-muted-foreground">Esc</kbd>
            </div>
            <ul className="max-h-[55vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">Sonuç bulunamadı.</li>
              ) : (
                results.map((item) => {
                  const Icon = ICONS[item.icon];
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          setPaletteOpen(false);
                          setQuery("");
                        }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{item.label}</span>
                          {item.description ? (
                            <span className="block truncate text-[0.72rem] text-muted-foreground">{item.description}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground/70">{item.group}</span>
                      </Link>
                    </li>
                  );
                })
              )}
            </ul>
            <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-4 py-2 text-[0.68rem] text-muted-foreground">
              <span>{flatItems.length} sayfa</span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3 text-primary" aria-hidden="true" /> Yalnızca yetkin olduğun sayfalar
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminLockIcon({ className }: { className?: string }) {
  return <Lock className={className} aria-hidden="true" />;
}

export { Activity, Bug, Database, Flag, Gauge, Users, ShieldAlert };
