import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, Tv } from "lucide-react";
import { PairApprove } from "@/components/auth/PairApprove";
import { ButtonLink } from "@/components/ui/kit";
import { getPairing } from "@/lib/auth/pairing";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = {
  title: "TV eşleştirme",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** Render sırasında saat okumak yerine tek yardımcıda karar verilir. */
function isPairingExpired(pairing: { expiresAt: Date } | null): pairing is null {
  return !pairing || pairing.expiresAt.getTime() <= Date.now();
}

/**
 * Telefon tarafı onay sayfası. QR bu adrese gider.
 * Giriş yapılmamışsa önce giriş istenir; oturum yoksa çerez aktarılamaz.
 */
export default async function PairApprovePage({ params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const user = await getSessionUser();
  const pairing = await getPairing(secret).catch(() => null);

  if (isPairingExpired(pairing)) {
    return (
      <main className="grid min-h-dvh place-items-center px-4 py-8">
        <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <ShieldAlert className="size-7 text-amber-500" aria-hidden="true" />
          <h1 className="text-lg font-bold">Kod geçersiz</h1>
          <p className="text-sm text-muted-foreground">
            Bu eşleştirmenin süresi dolmuş ya da kullanılmış. TV uygulamasında yeni kod oluştur.
          </p>
          <ButtonLink href="/uygulama-indir" variant="secondary" size="sm">
            TV uygulamasını indir
          </ButtonLink>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="grid min-h-dvh place-items-center px-4 py-8">
        <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-accent-soft text-primary">
            <Tv className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-lg font-bold">TV&apos;yi hesabına bağla</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Onaylamak için giriş yapmalısın. Giriş yaptıktan sonra bu sayfaya dönüp tekrar dene.
          </p>
          <ButtonLink href="/giris" size="sm">
            Giriş yap
          </ButtonLink>
          <Link
            href="/"
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Ana sayfaya dön
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <PairApprove
        secret={secret}
        username={user.username ?? user.name}
        expiresAt={pairing.expiresAt.toISOString()}
      />
    </main>
  );
}
