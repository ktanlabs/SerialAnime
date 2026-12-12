import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, Tv } from "lucide-react";
import { PairApprove } from "@/components/auth/PairApprove";
import { PairShell } from "@/components/auth/PairShell";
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
 * TV'nin kendini tanıttığı etiket varsa onaydan önce gösterilir: kullanıcı hangi cihaza izin
 * verdiğini görür.
 */
export default async function PairApprovePage({ params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const user = await getSessionUser();
  const pairing = await getPairing(secret).catch(() => null);

  if (isPairingExpired(pairing)) {
    return (
      <PairShell>
        <div className="flex flex-col items-center gap-3 rounded-surface border bg-card px-5 py-8 text-center shadow-surface sm:px-6">
          <span className="grid size-12 place-items-center rounded-surface bg-amber-500/12 text-amber-500">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-lg font-semibold tracking-[-0.02em]">Kod geçersiz</h1>
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
            Bu eşleştirmenin süresi dolmuş ya da kullanılmış. TV uygulamasında yeni kod oluştur.
          </p>
          <ButtonLink href="/uygulama-indir" variant="secondary" size="sm" className="mt-1">
            TV uygulamasını indir
          </ButtonLink>
        </div>
      </PairShell>
    );
  }

  if (!user) {
    return (
      <PairShell>
        <div className="flex flex-col items-center gap-3 rounded-surface border bg-card px-5 py-8 text-center shadow-surface sm:px-6">
          <span className="grid size-12 place-items-center rounded-surface bg-accent-soft text-primary">
            <Tv className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-lg font-semibold tracking-[-0.02em]">TV&apos;yi hesabına bağla</h1>
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
            Onaylamak için giriş yapmalısın. Giriş yaptıktan sonra bu sayfaya dönüp tekrar dene.
          </p>
          <ButtonLink href="/giris" size="sm" className="mt-1">
            Giriş yap
          </ButtonLink>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Ana sayfaya dön
          </Link>
        </div>
      </PairShell>
    );
  }

  return (
    <PairShell>
      <PairApprove
        secret={secret}
        username={user.username ?? user.name}
        deviceLabel={pairing.deviceLabel}
        expiresAt={pairing.expiresAt.toISOString()}
      />
    </PairShell>
  );
}
