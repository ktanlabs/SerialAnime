"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeShelf } from "@/components/gamification/BadgeShelf";
import { LevelBar } from "@/components/gamification/LevelBar";
import { authClient } from "@/lib/auth/auth-client";

/**
 * Faz 1: oturum durumuna göre giriş çağrısı ya da hesap özeti.
 * Profil sayfasının tam içeriği (vitrin, listeler, rozetler) Faz 4 ve 6'da gelir.
 */
export function ProfileOverview() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <div className="h-32 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Oturum kontrol ediliyor" />
    );
  }

  if (!session) {
    return (
      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">SerialAnime&apos;ye katıl</h2>
        <p className="mt-1 text-sm text-muted">
          Animeni takip et, listeler oluştur ve toplulukla tartış.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/kayit"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-accent px-6 font-semibold text-accent-fg"
          >
            Hesap oluştur
          </Link>
          <Link
            href="/giris"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-surface-2 px-6 font-semibold"
          >
            Giriş yap
          </Link>
        </div>
      </section>
    );
  }

  const handle = (session.user as { username?: string | null }).username ?? session.user.name;

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <p className="text-sm text-muted">Giriş yapıldı</p>
      <h2 className="font-display text-2xl font-bold">@{handle}</h2>
      <p className="mt-1 text-sm text-muted">{session.user.email}</p>
      <div className="mt-4">
        <LevelBar />
      </div>
      <div className="mt-4">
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
        className="mt-4 h-12 w-full rounded-full bg-surface-2 px-6 font-semibold"
      >
        Çıkış yap
      </button>
    </section>
  );
}
