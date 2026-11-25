import type { Metadata } from "next";
import Link from "next/link";
import { Tv } from "lucide-react";
import { PairCodeForm } from "@/components/auth/PairCodeForm";
import { PairShell } from "@/components/auth/PairShell";
import { ButtonLink } from "@/components/ui/kit";
import { PAIRING_TTL_MINUTES } from "@/lib/auth/pairing";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = {
  title: "TV eşleştirme",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * TV eşleştirmenin kod ile yapılan yolu.
 *
 * QR okutulamadığında kullanıcı TV ekranındaki 6 haneli kodu buraya yazar. Sayfa oturum ister:
 * aktarılacak şey kullanıcının kendi oturumudur. Kodun ömrü sunucudaki sabitten gelir.
 */
export default async function PairCodePage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <PairShell>
        <div className="glass-card flex flex-col items-center gap-3 px-5 py-8 text-center sm:px-6">
          <span className="grid size-12 place-items-center rounded-full border border-foreground/15 bg-foreground/5 text-foreground">
            <Tv className="size-6" aria-hidden="true" />
          </span>
          <h1 className="screen-head text-[1.0625rem]">TV&apos;yi hesabına bağla</h1>
          <p className="text-[0.8125rem] leading-relaxed text-muted-foreground text-pretty">
            Onaylamak için giriş yapmalısın. Giriş yaptıktan sonra bu sayfaya dönüp TV&apos;deki
            kodu yaz.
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
      <PairCodeForm username={user.username ?? user.name} ttlMinutes={PAIRING_TTL_MINUTES} />
    </PairShell>
  );
}
