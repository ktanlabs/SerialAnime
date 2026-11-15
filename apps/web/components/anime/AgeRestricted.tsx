import Link from "next/link";

interface AgeRestrictedProps {
  signedIn: boolean;
}

/** 18+ bir sayfaya erişim yetkisi olmayan izleyicinin gördüğü sayfa (içerik hiç gönderilmez). */
export function AgeRestricted({ signedIn }: AgeRestrictedProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Bu içerik yaş kısıtlı</h1>
      <p className="text-muted-foreground">
        {signedIn
          ? "Bu sayfa yalnızca 18 yaşını doldurmuş ve 18+ içerik tercihini açmış kullanıcılara gösterilir."
          : "Bu sayfa yalnızca 18 yaşını doldurmuş ve giriş yapmış kullanıcılara gösterilir."}
      </p>
      <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
        {signedIn ? (
          <Link
            href="/ayarlar"
            className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
          >
            Ayarlara git
          </Link>
        ) : (
          <Link
            href="/giris"
            className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
          >
            Giriş yap
          </Link>
        )}
        <Link href="/" className="inline-flex h-12 items-center justify-center rounded-lg bg-muted px-6 font-semibold">
          Ana sayfaya dön
        </Link>
      </div>
    </div>
  );
}
