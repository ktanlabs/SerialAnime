/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Bell, ListVideo, Menu, MessageCircle, Search, UserRound } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { ProfileMenu } from "@/components/shell/ProfileMenu";
import { RouteProgress } from "@/components/shell/RouteProgress";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

export interface TopNavUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

interface TopNavProps {
  hidden?: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  user?: TopNavUser | null;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

interface AnimeSuggestion {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  seasonYear: number | null;
  format: string | null;
  episodes: number | null;
}

interface UserSuggestion {
  username: string;
  name: string;
  image: string | null;
}

interface ListSuggestion {
  id: number;
  slug: string;
  name: string;
  ownerUsername: string | null;
  itemCount: number;
}

const FORMAT_TEXT: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "Kısa",
  MOVIE: "Film",
  OVA: "OVA",
  ONA: "ONA",
  SPECIAL: "Özel",
};

const ROUTES = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/anime", label: "Anime" },
  { href: "/takvim", label: "Takvim" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/odalar", label: "Odalar" },
  { href: "/listelerim", label: "Listelerim", signedInOnly: true },
] as const;

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

function AnimeRow({ item, onPick }: { item: AnimeSuggestion; onPick: () => void }) {
  const meta = [
    item.seasonYear ? String(item.seasonYear) : null,
    item.format ? (FORMAT_TEXT[item.format] ?? item.format) : null,
    item.episodes ? `${item.episodes} bölüm` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/anime/${item.slug}`}
      onClick={onPick}
      className="flex items-center gap-2.5 rounded-control px-1.5 py-1.5 transition-colors hover:bg-secondary"
    >
      <span
        className="h-12 w-9 shrink-0 overflow-hidden rounded-item bg-secondary"
        style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
      >
        {item.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- küçük sabit kapak
          <img src={item.coverUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" loading="lazy" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-semibold">{item.title}</span>
        {meta ? <span className="block truncate text-[0.7rem] text-muted-foreground">{meta}</span> : null}
      </span>
    </Link>
  );
}

function UserRow({ item, onPick }: { item: UserSuggestion; onPick: () => void }) {
  return (
    <Link
      href={`/u/${item.username}`}
      onClick={onPick}
      className="flex items-center gap-2.5 rounded-control px-1.5 py-1.5 transition-colors hover:bg-secondary"
    >
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-xs font-bold text-muted-foreground">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- küçük sabit avatar
          <img src={item.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" loading="lazy" />
        ) : (
          item.username.slice(0, 1).toLocaleUpperCase("tr")
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-semibold">{item.name}</span>
        <span className="block truncate text-[0.7rem] text-muted-foreground">@{item.username}</span>
      </span>
      <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function ListRow({ item, onPick }: { item: ListSuggestion; onPick: () => void }) {
  return (
    <Link
      href={`/liste/${item.slug}`}
      onClick={onPick}
      className="flex items-center gap-2.5 rounded-control px-1.5 py-1.5 transition-colors hover:bg-secondary"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-item bg-secondary text-muted-foreground">
        <ListVideo className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-semibold">{item.name}</span>
        <span className="block truncate text-[0.7rem] text-muted-foreground">
          {item.ownerUsername ? `@${item.ownerUsername} · ` : ""}
          {item.itemCount} anime
        </span>
      </span>
    </Link>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <p className="px-2 pb-1 pt-2 text-[0.64rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </p>
  );
}

export function TopNav({
  unreadNotifications,
  unreadMessages,
  user,
  onOpenSearch,
  onOpenNotifications,
  onOpenMenu,
}: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [term, setTerm] = useState("");
  const [anime, setAnime] = useState<AnimeSuggestion[]>([]);
  const [users, setUsers] = useState<UserSuggestion[]>([]);
  const [lists, setLists] = useState<ListSuggestion[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const isHome = pathname === "/";
  const overHero = isHome && !scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const query = term.trim();
    if (query.length < 2) {
      setAnime([]);
      setUsers([]);
      setLists([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}&type=mixed`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { anime: [], users: [], lists: [] }))
        .then((data: { anime?: AnimeSuggestion[]; users?: UserSuggestion[]; lists?: ListSuggestion[] }) => {
          if (controller.signal.aborted) return;
          setAnime((data.anime ?? []).slice(0, 4));
          setUsers((data.users ?? []).slice(0, 3));
          setLists((data.lists ?? []).slice(0, 3));
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setAnime([]);
            setUsers([]);
            setLists([]);
          }
        });
    }, 240);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  useEffect(() => {
    if (!suggestOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (!formRef.current?.contains(event.target as Node)) setSuggestOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSuggestOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [suggestOpen]);

  const routes = ROUTES.filter((route) => user || !("signedInOnly" in route));
  const active =
    routes.find(
      (route) => route.href !== "/" && (pathname === route.href || pathname.startsWith(`${route.href}/`)),
    )?.href ?? (pathname === "/" ? "/" : null);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = term.trim();
    setSuggestOpen(false);
    router.push(query ? `/ara?q=${encodeURIComponent(query)}` : "/ara");
  }

  function closeSuggestions() {
    setSuggestOpen(false);
    setTerm("");
  }

  const showSuggestions = suggestOpen && term.trim().length >= 2;
  const hasResults = anime.length + users.length + lists.length > 0;

  return (
    <header
      id="header"
      className={cn(
        "z-40 w-full transition-[background-color,border-color,backdrop-filter] duration-300 ease-out",
        isHome ? "fixed inset-x-0 top-0" : "sticky top-0",
        overHero
          ? "border-b border-transparent bg-gradient-to-b from-black/80 via-black/35 to-transparent text-white"
          : "border-b border-border/70 bg-background/85 text-foreground backdrop-blur-xl backdrop-saturate-150",
      )}
    >
      <div className="safe-top mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-10">
        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="press-flat flex h-10 shrink-0 items-center rounded-control pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLockup compact />
        </Link>

        <form ref={formRef} onSubmit={submitSearch} role="search" className="relative min-w-0 flex-1 md:hidden">
          <label className="relative flex items-center">
            <span className="sr-only">Anime, kişi veya liste ara</span>
            <Search
              className={cn(
                "pointer-events-none absolute left-2.5 size-4",
                overHero ? "text-white/75" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <input
              type="search"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
                setSuggestOpen(true);
              }}
              onFocus={() => setSuggestOpen(true)}
              placeholder="Ara…"
              autoComplete="off"
              enterKeyHint="search"
              role="combobox"
              aria-expanded={showSuggestions}
              aria-haspopup="listbox"
              aria-controls="arama-onerileri"
              className={cn(
                "h-9 w-full rounded-control pl-8 pr-2.5 text-base outline-none transition-colors sm:text-sm",
                overHero
                  ? "border border-white/20 bg-black/45 text-white placeholder:text-white/70 focus-visible:border-white/50"
                  : "border border-border bg-secondary/60 text-foreground placeholder:text-muted-foreground focus-visible:border-ring",
              )}
            />
          </label>

          {showSuggestions ? (
            <div
              id="arama-onerileri"
              role="listbox"
              aria-label="Arama sonuçları"
              className="absolute inset-x-0 top-[calc(100%+0.45rem)] z-50 max-h-[70dvh] overflow-y-auto rounded-surface border border-border bg-popover p-1.5 text-popover-foreground shadow-float"
            >
              {hasResults ? (
                <>
                  {anime.length > 0 ? (
                    <>
                      <SectionLabel>Anime</SectionLabel>
                      {anime.map((item) => (
                        <AnimeRow key={item.id} item={item} onPick={closeSuggestions} />
                      ))}
                    </>
                  ) : null}

                  {users.length > 0 ? (
                    <>
                      <SectionLabel>Kullanıcılar</SectionLabel>
                      {users.map((item) => (
                        <UserRow key={item.username} item={item} onPick={closeSuggestions} />
                      ))}
                    </>
                  ) : null}

                  {lists.length > 0 ? (
                    <>
                      <SectionLabel>Listeler</SectionLabel>
                      {lists.map((item) => (
                        <ListRow key={item.id} item={item} onPick={closeSuggestions} />
                      ))}
                    </>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setSuggestOpen(false);
                      router.push(`/ara?q=${encodeURIComponent(term.trim())}`);
                    }}
                    className="mt-1 flex h-9 w-full items-center justify-center gap-1.5 rounded-control bg-secondary text-[0.75rem] font-semibold text-foreground transition-colors hover:bg-accent"
                  >
                    Tüm sonuçlar
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <p className="px-2 py-3 text-center text-[0.78rem] text-muted-foreground">
                  Sonuç yok. Enter&apos;a basıp arama sayfasında dene.
                </p>
              )}
            </div>
          ) : null}
        </form>

        <nav aria-label="Ana gezinme" className="hidden min-w-0 flex-1 items-center gap-1 pl-4 md:flex lg:gap-2">
          {routes.map((route) => {
            const isActive = active === route.href;
            return (
              <Link
                key={route.href}
                href={route.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center px-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  overHero
                    ? isActive
                      ? "font-semibold text-white"
                      : "text-white/75 hover:text-white"
                    : isActive
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                )}
              >
                {route.label}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-2.5 bottom-1 h-0.5 rounded-full",
                      overHero ? "bg-white" : "bg-primary",
                    )}
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Ara"
            data-tour="search"
            className={cn(
              "hidden h-9 items-center gap-2 rounded-control px-3 text-sm transition-colors md:flex md:w-44 lg:w-52",
              overHero
                ? "border border-white/20 bg-black/30 text-white/80 hover:border-white/35 hover:bg-black/45 hover:text-white"
                : "border border-border bg-secondary/50 text-muted-foreground hover:border-line-strong hover:text-foreground",
            )}
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Ara…</span>
            <kbd
              className={cn(
                "ml-auto hidden shrink-0 rounded-item px-1.5 py-0.5 font-sans text-[0.65rem] font-medium lg:block",
                overHero ? "bg-white/15 text-white/90" : "bg-accent text-muted-foreground",
              )}
            >
              /
            </kbd>
          </button>

          {user ? (
            <Link
              href="/mesajlar"
              aria-label={withCount("Mesajlar", unreadMessages)}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "relative hidden size-9 md:inline-flex",
                overHero && "text-white hover:bg-white/10 hover:text-white",
              )}
            >
              <MessageCircle className="size-[1.1rem]" aria-hidden="true" />
              <CountBadge count={unreadMessages} />
            </Link>
          ) : null}

          {user ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={withCount("Bildirimler", unreadNotifications)}
              aria-haspopup="dialog"
              data-tour="notifications"
              onClick={onOpenNotifications}
              className={cn("relative size-9", overHero && "text-white hover:bg-white/10 hover:text-white")}
            >
              <Bell className="size-[1.1rem]" aria-hidden="true" />
              <CountBadge count={unreadNotifications} />
            </Button>
          ) : null}

          <ThemeToggle className={cn("hidden size-9 md:inline-flex", overHero && "text-white hover:bg-white/10 hover:text-white")} />

          {user ? <ProfileMenu user={user} compact /> : null}

          {!user ? (
            <Link
              href="/giris"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-9 items-center px-3.5 text-[0.8rem] font-semibold md:px-4 md:text-sm",
              )}
            >
              Giriş yap
            </Link>
          ) : null}

          <Button
            variant="ghost"
            size="icon"
            className={cn("size-9 md:hidden", overHero && "text-white hover:bg-white/10 hover:text-white")}
            aria-label="Menüyü aç"
            aria-haspopup="dialog"
            data-tour="menu"
            onClick={onOpenMenu}
          >
            <Menu aria-hidden="true" />
          </Button>
        </div>
      </div>

      <RouteProgress />
    </header>
  );
}
