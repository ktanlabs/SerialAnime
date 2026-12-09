import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface AgeRestrictedProps {
  signedIn: boolean;
}

/** 18+ bir sayfaya erişim yetkisi olmayan izleyicinin gördüğü sayfa (içerik hiç gönderilmez). */
export function AgeRestricted({ signedIn }: AgeRestrictedProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <p className="kicker">Yaş kısıtı</p>
      <h1 className="display-title text-[1.375rem] sm:text-[2.35rem]">Bu içerik yaş kısıtlı</h1>
      <p className="max-w-[52ch] text-[0.875rem] leading-relaxed text-muted-foreground">
        {signedIn
          ? "Bu sayfa yalnızca 18 yaşını doldurmuş ve 18+ içerik tercihini açmış kullanıcılara gösterilir."
          : "Bu sayfa yalnızca 18 yaşını doldurmuş ve giriş yapmış kullanıcılara gösterilir."}
      </p>
      <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
        <Link href={signedIn ? "/ayarlar" : "/giris"} className={buttonVariants({ size: "default" })}>
          {signedIn ? "Ayarlara git" : "Giriş yap"}
        </Link>
        <Link href="/" className={buttonVariants({ variant: "secondary", size: "default" })}>
          Ana sayfaya dön
        </Link>
      </div>
    </div>
  );
}
