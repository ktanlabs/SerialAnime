"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Bookmark,
  CalendarDays,
  Compass,
  Crown,
  Gift,
  Home,
  ListVideo,
  MessageCircle,
  MessagesSquare,
  Newspaper,
  Radio,
  Search,
  Settings2,
  Shield,
  Smartphone,
  Sparkles,
  Trophy,
  User,
  X,
} from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { useSyncExternalStore } from "react";
import { isNativeApp } from "@/lib/platform/capacitor";

interface MegaMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
  canModerate: boolean;
  signedIn?: boolean;
}

interface MenuItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Her zaman görünen ana yollar. */
const PRIMARY: readonly MenuItem[] = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/anime", label: "Anime", icon: Compass },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare },
  { href: "/odalar", label: "Odalar", icon: Radio },
];

/** Girişli kullanıcının kişisel kısayolları. */
const ACCOUNT: readonly MenuItem[] = [
  { href: "/profil", label: "Profil", icon: User },
  { href: "/mesajlar", label: "Mesajlar", icon: MessageCircle },
  { href: "/bildirimler", label: "Bildirimler", icon: Bell },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo },
];

/** İkincil yüzeyler: iki sütunlu sakin ızgara. */
const MORE: readonly MenuItem[] = [
  { href: "/gorevler", label: "Görevler", icon: Trophy },
  { href: "/liderlik", label: "Liderlik", icon: Crown },
  { href: "/wrapped", label: "Wrapped", icon: Sparkles },
  { href: "/davet", label: "Davet et", icon: Gift },
  { href: "/blog", label: "Blog", icon: Newspaper },
  { href: "/uygulama-indir", label: "Uygulama", icon: Smartphone },
];

function MenuRow({ item, onNavigate }: { item: MenuItem; onNavigate: () => void }) {
  const Icon = item.icon;
  return (
    <SheetClose asChild>
      <Link
        href={item.href}
        onClick={onNavigate}
        className="flex h-11 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-semibold text-foreground transition-colors hover:bg-secondary active:bg-secondary"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-control bg-secondary text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    </SheetClose>
  );
}

/**
 * Üç çizgi menüsü — sade, tek sütun.
 *
 * Arama alanı → ana yollar → kişisel kısayollar → iki sütunlu ikincil liste →
 * ayarlar. Tür çipleri ve uzun grup açıklamaları kaldırıldı: menü tek bakışta
 * taranır, her satır 44 px dokunma hedefidir.
 */
export function MegaMenu({ open, onOpenChange, onOpenSearch, canModerate, signedIn = false }: MegaMenuProps) {
  const native = useSyncExternalStore(
    () => () => undefined,
    () => isNativeApp(),
    () => false,
  );
  const moreItems = native ? MORE.filter((item) => item.href !== "/uygulama-indir") : MORE;
  const close = () => onOpenChange(false);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Menü"
      hideTitle
      contentClassName="sheet-side safe-top safe-bottom inset-y-0 right-0 flex w-full max-w-sm flex-col bg-card text-foreground"
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-3">
        <h2 className="text-base font-semibold">Menü</h2>
        <SheetClose asChild>
          <IconButton label="Menüyü kapat">
            <X className="size-5" aria-hidden="true" />
          </IconButton>
        </SheetClose>
      </div>

      <nav aria-label="Menü" className="flex-1 overflow-y-auto px-3 pb-8">
        <button
          type="button"
          onClick={() => {
            close();
            onOpenSearch();
          }}
          className="flex h-11 w-full items-center gap-2.5 rounded-control border border-border bg-secondary/60 px-4 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          Anime, kişi veya gönderi ara
        </button>

        <ul className="mt-3 flex flex-col gap-0.5">
          {PRIMARY.map((item) => (
            <li key={item.href}>
              <MenuRow item={item} onNavigate={close} />
            </li>
          ))}
        </ul>

        {signedIn ? (
          <>
            <p className="px-3 pb-1.5 pt-5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Hesabın
            </p>
            <ul className="flex flex-col gap-0.5">
              {ACCOUNT.map((item) => (
                <li key={item.href}>
                  <MenuRow item={item} onNavigate={close} />
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <p className="px-3 pb-1.5 pt-5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          Daha fazla
        </p>
        <ul className="grid grid-cols-2 gap-1">
          {moreItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <SheetClose asChild>
                  <Link
                    href={item.href}
                    onClick={close}
                    className="flex h-11 items-center gap-2 rounded-control bg-secondary/50 px-2.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </SheetClose>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-col gap-1 border-t border-border pt-3">
          <SheetClose asChild>
            <Link
              href="/ayarlar"
              onClick={close}
              className="flex h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors hover:bg-secondary"
            >
              <Settings2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Ayarlar
            </Link>
          </SheetClose>
          <SheetClose asChild>
            <Link
              href="/topluluk/kaydedilenler"
              onClick={close}
              className="flex h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors hover:bg-secondary"
            >
              <Bookmark className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Kaydedilenler
            </Link>
          </SheetClose>
          {canModerate ? (
            <SheetClose asChild>
              <Link
                href="/moderasyon"
                onClick={close}
                className="flex h-11 items-center gap-3 rounded-control bg-accent-soft px-3 text-sm font-semibold text-primary"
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
