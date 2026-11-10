"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Sparkles, UserRound } from "lucide-react";
import { BadgeShelf } from "@/components/gamification/BadgeShelf";
import { LevelBar } from "@/components/gamification/LevelBar";
import { ButtonLink, Panel } from "@/components/ui/kit";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth/auth-client";

/** Oturum durumuna göre giriş çağrısı ya da hesap özeti (seviye çubuğu ve rozetler). */
export function ProfileOverview() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <Panel className="flex items-center gap-4" role="status" aria-busy="true" aria-label="Oturum kontrol ediliyor">
        <Skeleton className="size-16 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-56 max-w-full" />
          <Skeleton className="mt-1 h-2 w-full rounded-full" />
        </div>
      </Panel>
    );
  }

  if (!session) {
    return (
      <Panel className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
            <UserRound className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">SerialAnime&apos;ye katıl</h2>
            <p className="mt-0.5 text-sm text-muted">Animeni takip et, listeler oluştur ve toplulukla tartış.</p>
          </div>
        </div>
        {/* Izgara: düğmeler satırı doldurur, yükseklikleri korunur (flex-1 kolon düzende yüksekliği ezerdi). */}
        <div className="grid gap-2 sm:grid-cols-2">
          <ButtonLink href="/kayit">Hesap oluştur</ButtonLink>
          <ButtonLink href="/giris" variant="secondary">
            Giriş yap
          </ButtonLink>
        </div>
      </Panel>
    );
  }

  const handle = (session.user as { username?: string | null }).username ?? session.user.name;
  const initial = handle.slice(0, 1).toUpperCase();

  return (
    <Panel className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <span
          className="accent-gradient grid size-14 shrink-0 place-items-center rounded-full font-display text-xl font-bold text-accent-fg shadow-card"
          aria-hidden="true"
        >
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="size-3" aria-hidden="true" />
            Giriş yapıldı
          </p>
          <h2 className="truncate font-display text-xl font-bold tracking-tight sm:text-2xl">@{handle}</h2>
          <p className="truncate text-sm text-muted">{session.user.email}</p>
        </div>
        <Link
          href={`/u/${handle}`}
          className="hidden shrink-0 text-sm font-semibold text-accent hover:underline sm:inline"
        >
          Profili gör
        </Link>
      </div>

      <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface-2/50 p-3.5">
        <LevelBar />
        <BadgeShelf />
      </div>

      <button
        type="button"
        onClick={() =>
          authClient.signOut({
            fetchOptions: {
              onSuccess: () => {
                router.push("/");
                router.refresh();
              },
            },
          })
        }
        className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold text-muted transition-colors hover:border-danger/40 hover:text-danger"
      >
        <LogOut className="size-4" aria-hidden="true" />
        Çıkış yap
      </button>
    </Panel>
  );
}
