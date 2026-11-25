"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  Bug,
  CalendarDays,
  Crown,
  Compass,
  Cookie,
  Copyright,
  Gift,
  ListVideo,
  Newspaper,
  Rocket,
  ScrollText,
  Search,
  Shield,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { GENRE_LABELS, labelOf } from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { MEGA_MENU_GROUPS } from "@/lib/core/routes";

interface MegaMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
  canModerate: boolean;
}

const ICONS: Record<string, LucideIcon> = {
  "/anime": Compass,
  "/takvim": CalendarDays,
  "/listelerim": ListVideo,
  "/gorevler": Trophy,
  "/basarimlar": Award,
  "/liderlik": Crown,
  "/market": ShoppingBag,
  "/davet": Gift,
  "/wrapped": Sparkles,
  "/blog": Newspaper,
  "/uygulama-indir": Smartphone,
  "/surum-notlari": Rocket,
  "/hata-bildir": Bug,
  "/dmca": Copyright,
  "/gizlilik": ShieldCheck,
  "/sartlar": ScrollText,
  "/topluluk-kurallari": Users,
  "/cerezler": Cookie,
};

/** Menüdeki tür kısayolları: her biri katalogda gerçek bir süzgece gider. */
const MENU_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Romance",
  "Sci-Fi",
  "Mystery",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

/** Menünün en üstündeki dört kısayol: en sık gidilen yerlere tek dokunuş. */
const SHORTCUTS: readonly { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/anime", label: "Katalog", icon: Compass },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo },
  { href: "/gorevler", label: "Görevler", icon: Trophy },
];

/**
 * Üç çizgi menüsü: sağdan açılan tam yükseklik panel.
 * Arama → dört kısayol → gruplu bağlantı listesi → ayarlar. Moderasyon girişi yalnızca yetkililere görünür.
 */
export function MegaMenu({ open, onOpenChange, onOpenSearch, canModerate }: MegaMenuProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Menü"
      hideTitle
      contentClassName="sheet-side safe-top safe-bottom inset-y-0 right-0 flex w-full max-w-sm flex-col bg-bg text-foreground shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
        <h2 className="text-lg font-semibold">Menü</h2>
        <SheetClose asChild>
          <IconButton label="Menüyü kapat">
            <X className="size-5" aria-hidden="true" />
          </IconButton>
        </SheetClose>
      </div>

      <nav aria-label="Menü" className="flex-1 overflow-y-auto px-4 pb-8">
        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            onOpenSearch();
          }}
          className="mt-3 flex h-12 w-full items-center gap-3 rounded-lg border border-border bg-card px-4 text-left text-sm text-muted-foreground shadow-sm transition-colors hover:border-input hover:text-foreground"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          Anime, kullanıcı veya gönderi ara
        </button>

        <ul className="mt-2 grid grid-cols-2 gap-1">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.href}>
              <SheetClose asChild>
                <Link
                  href={shortcut.href}
                  className="flex h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <shortcut.icon className="size-[1.15rem] text-primary" aria-hidden="true" />
                  <span className="truncate">{shortcut.label}</span>
                </Link>
              </SheetClose>
            </li>
          ))}
        </ul>

        <section aria-labelledby="menu-turler" className="mt-5">
          <h3 id="menu-turler" className="px-1 text-xs font-semibold text-muted-foreground">
            Türler
          </h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {MENU_GENRES.map((genre) => (
              <li key={genre}>
                <SheetClose asChild>
                  <Link
                    href={`/anime?tur=${encodeURIComponent(genre)}`}
                    className="chip"
                  >
                    {labelOf(GENRE_LABELS, genre) ?? genre}
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        </section>

        {MEGA_MENU_GROUPS.map((group) => (
          <section key={group.title} className="mt-6">
            <h3 className="px-1 text-xs font-semibold text-muted-foreground">{group.title}</h3>
            <ul className="mt-2 overflow-hidden rounded-lg border border-border bg-card">
              {group.items.map((item, index) => {
                const Icon = ICONS[item.href] ?? Sparkles;
                return (
                  <li key={item.href} className={index === 0 ? "" : "border-t border-border"}>
                    <SheetClose asChild>
                      <Link
                        href={item.href}
                        className="flex h-11 items-center gap-3 px-3 text-sm font-medium transition-colors hover:bg-muted active:bg-muted"
                      >
                        <Icon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        {item.label}
                      </Link>
                    </SheetClose>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <div className="mt-6 flex flex-col gap-2">
          <SheetClose asChild>
            <Link
              href="/ayarlar"
              className="flex h-11 items-center gap-3 rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted"
            >
              <SlidersHorizontal
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Görünüm ve ayarlar
            </Link>
          </SheetClose>

          {canModerate ? (
            <SheetClose asChild>
              <Link
                href="/moderasyon"
                className="flex h-11 items-center gap-3 rounded-lg border border-primary/30 bg-accent-soft px-3 text-sm font-semibold text-primary transition-colors hover:border-primary/60"
              >
                <Shield className="size-4 shrink-0" aria-hidden="true" />
                Moderasyon paneli
              </Link>
            </SheetClose>
          ) : null}
        </div>
      </nav>
    </Sheet>
  );
}
