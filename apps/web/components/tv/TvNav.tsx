"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Film,
  Home,
  ListVideo,
  LogIn,
  LogOut,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

interface TvNavProps {
  signedIn: boolean;
}

const ITEMS = [
  { href: "/", label: "Ana Sayfa", icon: Home, signedInOnly: false },
  { href: "/anime", label: "Animeler", icon: Film, signedInOnly: false },
  { href: "/takvim", label: "Takvim", icon: CalendarDays, signedInOnly: false },
  { href: "/ara", label: "Ara", icon: Search, signedInOnly: false },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo, signedInOnly: true },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings, signedInOnly: false },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * TV üst çubuğu.
 *
 * 10 ft mesafesi için: büyük hedefler, kalın odak halkası ve açık seçili durum.
 * İlk açılışta odak etkin sekmeye verilir; kumandayla hemen gezinilebilir.
 */
export function TvNav({ signedIn }: TvNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const firstRef = useRef<HTMLDivElement>(null);
  const focusedOnce = useRef(false);

  // TV'de odak her zaman görünür ve büyük olsun.
  useEffect(() => {
    document.body.classList.add("tv-mode");
    return () => document.body.classList.remove("tv-mode");
  }, []);

  // İlk açılışta kumandanın başlangıç noktası: etkin sekme.
  useEffect(() => {
    if (focusedOnce.current) return;
    focusedOnce.current = true;
    const target = firstRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    (target ?? firstRef.current)?.focus({ preventScroll: true });
  }, []);

  async function handleLogout() {
    try {
      await authClient.signOut();
    } catch {
      /* no-op */
    }
    router.push("/");
    router.refresh();
  }

  const items = ITEMS.filter((item) => signedIn || !item.signedInOnly);

  return (
    <nav
      aria-label="TV gezinme"
      className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-background/80 px-8 py-4 backdrop-blur-xl"
    >
      <Link href="/" className="mr-2 flex shrink-0 items-center gap-2.5 rounded-control p-1">
        <BrandMark className="size-10" />
        <span className="text-xl font-extrabold tracking-[-0.03em]">
          Serial<span className="text-sakura">Anime</span>
        </span>
      </Link>

      <div ref={firstRef} className="flex min-w-0 items-center gap-2 overflow-x-auto no-scrollbar">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[3.25rem] shrink-0 items-center gap-2.5 rounded-full px-6 text-lg font-semibold transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-[0_6px_24px_-8px_var(--glow)]"
                  : "text-muted-foreground hover:bg-white/6 hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {signedIn ? (
          <>
            <Link
              href="/profil"
              aria-label="Profil"
              className="grid size-[3.25rem] place-items-center rounded-full bg-secondary text-foreground hover:bg-accent"
            >
              <UserRound className="size-5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex min-h-[3.25rem] items-center gap-2 rounded-full bg-secondary px-5 text-base font-semibold text-foreground hover:bg-accent"
            >
              <LogOut className="size-5" aria-hidden="true" />
              <span>Çıkış</span>
            </button>
          </>
        ) : (
          <Link
            href="/giris"
            className="flex min-h-[3.25rem] items-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground"
          >
            <LogIn className="size-5" aria-hidden="true" />
            <span>Giriş</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
