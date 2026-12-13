"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Film, CalendarDays, ListVideo, Settings, LogIn, LogOut } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { cn } from "@/lib/core/cn";

interface TvNavProps {
  signedIn: boolean;
}

const ITEMS = [
  { href: "/", label: "Ana Sayfa", icon: Home, signedInOnly: false },
  { href: "/anime", label: "Animeler", icon: Film, signedInOnly: false },
  { href: "/takvim", label: "Takvim", icon: CalendarDays, signedInOnly: false },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo, signedInOnly: true },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings, signedInOnly: false },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function TvNav({ signedIn }: TvNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  // TV'de odak her zaman görünür ve büyük olsun.
  useEffect(() => {
    document.body.classList.add("tv-mode");
    return () => document.body.classList.remove("tv-mode");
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
      className="sticky top-0 z-40 flex items-center gap-2 overflow-x-auto bg-background/95 px-4 py-3 backdrop-blur"
    >
      <span className="mr-2 shrink-0 text-lg font-bold tracking-tight text-primary">SerialAnime TV</span>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-control px-4 py-3 text-base font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground hover:bg-accent",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      {signedIn ? (
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="ml-auto flex shrink-0 items-center gap-2 rounded-control bg-secondary px-4 py-3 text-base font-semibold text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          <LogOut className="size-5" aria-hidden="true" />
          <span>Çıkış</span>
        </button>
      ) : (
        <Link
          href="/giris"
          className="ml-auto flex shrink-0 items-center gap-2 rounded-control bg-primary px-4 py-3 text-base font-semibold text-primary-foreground"
        >
          <LogIn className="size-5" aria-hidden="true" />
          <span>Giriş</span>
        </Link>
      )}
    </nav>
  );
}