"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Bell, Menu, MessageCircle, Search } from "lucide-react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { ProfileMenu } from "@/components/shell/ProfileMenu";
import { RouteProgress } from "@/components/shell/RouteProgress";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { cn } from "@/lib/core/cn";

export interface TopNavUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

interface TopNavProps {
  /** Geriye dönük uyum: çubuk artık her zaman görünür. */
  hidden?: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  user?: TopNavUser | null;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
}

interface Suggestion {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  seasonYear: number | null;
  format: string | null;
  episodes: number | null;
}

const FORMAT_TEXT: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "Kısa",
  MOVIE: "Film",
  OVA: "OVA",
  ONA: "ONA",
  SPECIAL: "Özel",
};

/**
 * Gezinme yolları — tek satır, kapsül içinde.
 */
const ROUTES = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/anime", label: "Anime" },
  { href: "/takvim", label: "Takvim" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/listelerim", label: "Listelerim", signedInOnly: true },
] as const;

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function withCount(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} okunmamış` : label;
}

/** Sonuç satırı: kapak, başlık ve kısa künye. */
function SuggestionRow({ item, onPick }: { item: Suggestion; onPick: () => void }) {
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
          <img src={item.coverUrl} alt="" className="size-full object-cover" loading="lazy" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-semibold">{item.title}</span>
        {meta ? <span className="block truncate text-[0.7rem] text-muted-foreground">{meta}</span> : null}
      </span>
    </Link>
  );
}

/**
 * Üst çubuk — her zaman yüzen cam kapsül.
 *
 * Mobilde markanın yanında gerçek bir arama kutusu durur. Yazarken sonuçlar
 * kutunun altında açılır; Enter'a basmadan bir sonuca gidilebilir. Masaüstünde
 * geniş arama alanı katmanı açar. İlerleme çubuğu kapsülün alt kenarına bağlıdır.
 */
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
  const [results, setResults] = useState<Suggestion[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Yazarken sonuçlar: 220 ms sessizlikten sonra sunucuya sorulur.
  useEffect(() => {
    const query = term.trim();
    if (query.length < 2) {
      setResults([]);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : { results: [] }))
        .then((data: { results?: Suggestion[] }) => {
          if (alive) setResults((data.results ?? []).slice(0, 6));
        })
        .catch(() => {
          if (alive) setResults([]);
        });
    }, 220);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [term]);

  // Dışarı tıklama ve Escape: öneri paneli kapanır.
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

  // Girişsiz ziyaretçiye yalnızca herkese açık yollar gösterilir.
  const routes = ROUTES.filter((route) => user || !("signedInOnly" in route));

  // Geçerli yol kapsülde işaretlenir; alt sayfalar üst yolun altında sayılır.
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

  const showSuggestions = suggestOpen && term.trim().length >= 2;

  return (
    <header className="pointer-events-none sticky top-0 z-40 flex justify-center px-2 pt-2 sm:px-3">
      <div
        id="header"
        className={cn(
          "pointer-events-auto relative w-full max-w-5xl rounded-xl border border-border bg-background/90 shadow-surface backdrop-blur-xl transition-all duration-300 ease-out",
          scrolled ? "px-2" : "px-2 sm:px-4",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-1.5 transition-[height] duration-300 sm:gap-2.5",
            scrolled ? "h-12" : "h-14 sm:h-16",
          )}
        >
          <Link
            href="/"
            aria-label="SerialAnime ana sayfa"
            className="press-flat flex h-10 shrink-0 items-center rounded-control pr-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-halo"
          >
            <BrandLockup compact />
          </Link>

          {/* Mobil arama kutusu: buton değil, gerçek alan. Öneriler altında açılır. */}
          <form ref={formRef} onSubmit={submitSearch} role="search" className="relative min-w-0 flex-1 md:hidden">
            <label className="relative flex items-center">
              <span className="sr-only">Anime ara</span>
              <Search
                className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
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
                placeholder="Anime ara"
                autoComplete="off"
                enterKeyHint="search"
                aria-expanded={showSuggestions}
                aria-controls="arama-onerileri"
                className="h-9 w-full rounded-control border border-border bg-secondary/50 pl-8 pr-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring sm:text-sm"
              />
            </label>

            {showSuggestions ? (
              <div
                id="arama-onerileri"
                role="listbox"
                aria-label="Arama sonuçları"
                className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-surface border border-border bg-card p-1.5 shadow-float"
              >
                {results.length > 0 ? (
                  <>
                    {results.map((item) => (
                      <SuggestionRow
                        key={item.id}
                        item={item}
                        onPick={() => {
                          setSuggestOpen(false);
                          setTerm("");
                        }}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSuggestOpen(false);
                        router.push(`/ara?q=${encodeURIComponent(term.trim())}`);
                      }}
                      className="mt-0.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-control bg-secondary text-[0.75rem] font-semibold text-foreground transition-colors hover:bg-accent"
                    >
                      Tüm sonuçlar
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <p className="px-2 py-3 text-center text-[0.78rem] text-muted-foreground">
                    Sonuç yok. Enter'a basıp arama sayfasında dene.
                  </p>
                )}
              </div>
            ) : null}
          </form>

          <div className="hidden min-w-0 flex-1 justify-center md:flex">
            <Segmented value={active} tone="header">
              {routes.map((route) => (
                <SegmentedItem key={route.href} value={route.href} href={route.href} className="text-sm tracking-tight">
                  {route.label}
                </SegmentedItem>
              ))}
            </Segmented>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            {/* Masaüstünde arama kapsülü: gömük alan görünümü, tıklayınca katman açılır. */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Ara"
              data-tour="search"
              className="field press-flat hidden h-10 items-center gap-2 px-3.5 text-sm text-muted-foreground md:flex md:w-52 lg:w-60"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Anime, kişi veya gönderi ara</span>
              <kbd className="ml-auto hidden shrink-0 rounded-item bg-accent px-1.5 py-0.5 font-sans text-[0.65rem] font-medium shadow-key lg:block">
                /
              </kbd>
            </button>

            {user ? (
              <Link
                href="/mesajlar"
                aria-label={withCount("Mesajlar", unreadMessages)}
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative hidden md:inline-flex")}
              >
                <MessageCircle aria-hidden="true" />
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
                className="relative"
              >
                <Bell aria-hidden="true" />
                <CountBadge count={unreadNotifications} />
              </Button>
            ) : null}

            <ThemeToggle className="hidden md:inline-flex" />

            {/* Mobil profil kısayolu: avatar, yoksa kişi simgesi. */}
            {user ? (
              <Link
                href="/profil"
                aria-label="Profilim"
                className="press-flat grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-secondary md:hidden"
              >
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 36px avatar
                  <img src={user.image} alt="" className="size-full object-cover" />
                ) : (
                  <span className="text-[0.8rem] font-bold text-muted-foreground">
                    {user.name.trim().charAt(0).toLocaleUpperCase("tr")}
                  </span>
                )}
              </Link>
            ) : null}

            {user ? (
              <div className="hidden md:block">
                <ProfileMenu user={user} />
              </div>
            ) : (
              <Link href="/giris" className={cn(buttonVariants({ size: "sm" }), "hidden h-10 px-4 md:inline-flex")}>
                Giriş
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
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
      </div>
    </header>
  );
}
