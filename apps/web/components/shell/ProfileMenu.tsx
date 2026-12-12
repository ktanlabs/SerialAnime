"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ListVideo,
  LogOut,
  MessageCircle,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { cn } from "@/lib/core/cn";

interface ProfileMenuUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

const ITEMS: readonly { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/profil", label: "Profilim", hint: "Gönderilerin ve istatistiklerin", icon: User },
  { href: "/listelerim", label: "Listelerim", hint: "Kendi listelerin ve sonra izle", icon: ListVideo },
  { href: "/mesajlar", label: "Mesajlar", hint: "Sohbetlerin", icon: MessageCircle },
  { href: "/bildirimler", label: "Bildirimler", hint: "Takipler ve etkileşimler", icon: Bell },
  { href: "/ayarlar", label: "Ayarlar", hint: "Profil, gizlilik ve görünüm", icon: Settings },
];

/**
 * Hesap menüsü — üst çubuktaki avatara basınca açılan panel.
 *
 * Dar ekranda da ekranın dışına taşmaz: genişlik görünüm alanıyla sınırlıdır.
 * Klavyeyle açılır, Escape ile kapanır ve odak tetikleyiciye döner.
 */
export function ProfileMenu({ user, compact = false }: { user: ProfileMenuUser; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const initial = (user.username ?? user.name).slice(0, 1).toUpperCase();

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Hesap menüsü: ${user.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "press-flat group/account flex items-center gap-2 rounded-control text-foreground transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-halo focus-visible:outline-none",
          compact ? "size-10 justify-center" : "h-11 pl-1 pr-2",
        )}
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- 32 px avatar
          <span className="block h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-border">
            <img src={user.image} alt="" loading="lazy" className="h-full w-full object-cover" />
          </span>
        ) : (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold uppercase text-foreground">
            {initial}
          </span>
        )}
        {compact ? null : (
          <>
            <span className="hidden max-w-28 truncate text-sm font-semibold lg:block">{user.name}</span>
            <ChevronDown
              className={cn(
                "hidden size-4 shrink-0 text-muted-foreground transition-transform lg:block",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            tabIndex={-1}
          />
          <div
            id={menuId}
            role="menu"
            aria-label="Hesap"
            className="animate-pop-in absolute right-0 top-[calc(100%+0.5rem)] z-50 flex max-h-[calc(100dvh-var(--header-h)-1rem)] w-[min(19rem,calc(100vw-1rem))] flex-col overflow-y-auto overscroll-contain rounded-surface border bg-popover text-popover-foreground shadow-float"
          >
            <Link
              href={user.username ? `/u/${user.username}` : "/profil"}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 border-b border-border/70 p-3 transition-colors hover:bg-accent/60"
            >
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-base font-bold uppercase text-muted-foreground ring-1 ring-border">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 44 px avatar
                  <img src={user.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  initial
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold leading-tight">{user.name}</span>
                {user.username ? (
                  <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
                ) : null}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>

            <ul className="flex flex-col gap-0.5 p-1.5">
              {ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="group/item flex items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-accent"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-item bg-secondary text-muted-foreground group-hover/item:text-primary">
                      <item.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.875rem] font-semibold leading-tight">{item.label}</span>
                      <span className="block truncate text-[0.7rem] text-muted-foreground">{item.hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="border-t border-border/70 p-1.5">
              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={() => {
                  setSigningOut(true);
                  authClient.signOut({
                    fetchOptions: {
                      onSuccess: () => {
                        setOpen(false);
                        router.push("/");
                        router.refresh();
                      },
                      onError: () => setSigningOut(false),
                    },
                  });
                }}
                className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
                {signingOut ? "Çıkılıyor…" : "Çıkış yap"}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
