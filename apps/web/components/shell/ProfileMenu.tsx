"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ListVideo, LogOut, Settings, User } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { cn } from "@/lib/core/cn";

interface ProfileMenuUser {
  name: string;
  username?: string | null;
  image?: string | null;
}

const ITEMS = [
  { href: "/profil", label: "Profilim", icon: User },
  { href: "/listelerim", label: "İzleme listem", icon: ListVideo },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings },
] as const;

/**
 * Hesap menüsü — üst çubuktaki avatar.
 *
 * Avatar artık yalnızca profile giden bir bağlantı değil, hesabın tamamını açan
 * bir menüdür: profil, izleme listesi, ayarlar ve çıkış tek yerde. Menü klavyeyle
 * açılır (Enter/Space), Escape ile kapanır ve odağı tetikleyiciye geri verir;
 * dışarı tıklama da kapatır.
 */
export function ProfileMenu({ user }: { user: ProfileMenuUser }) {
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
        className="press grid size-10 place-items-center rounded-full text-current hover:bg-white/10"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- 40 px avatar; dış kaynak, boyutu sınıf belirler
          <img
            src={user.image}
            alt=""
            loading="lazy"
            className="size-8 rounded-full object-cover ring-1 ring-white/25"
          />
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-white/15 text-[0.75rem] font-bold uppercase ring-1 ring-white/25">
            {initial}
          </span>
        )}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Hesap"
          className="animate-menu-in absolute right-0 top-[calc(100%+0.4rem)] z-50 w-60 overflow-hidden rounded-2xl border border-border bg-popover/95 text-popover-foreground shadow-lg backdrop-blur-xl"
        >
          <div className="flex items-center gap-2.5 border-b border-border px-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-sm font-bold uppercase text-muted-foreground ring-1 ring-border">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- 36 px avatar
                <img src={user.image} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold leading-tight">{user.name}</span>
              {user.username ? (
                <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
              ) : null}
            </span>
          </div>

          <ul className="p-1.5">
            {ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <item.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="border-t border-border p-1.5">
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
              className={cn(
                "flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium text-muted-foreground transition-colors",
                "hover:bg-destructive/10 hover:text-destructive disabled:opacity-60",
              )}
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              {signingOut ? "Çıkılıyor…" : "Çıkış yap"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
