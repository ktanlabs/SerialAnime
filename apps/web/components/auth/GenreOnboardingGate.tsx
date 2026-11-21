"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth/auth-client";

/**
 * Tür tercihlerini henüz tamamlamamış (ya da atlamamış) kullanıcıyı `/hosgeldin`e yönlendirir.
 *
 * Durum sunucudan okunur (`/api/onboarding/turler`): oturum nesnesine yeni sütun eklemek yerine
 * tek doğruluk kaynağı kullanılır. Giriş/kayıt ve yasal sayfalar muaftır; aksi hâlde giriş
 * yapamayan kullanıcı da yönlendirilirdi.
 */
const EXEMPT_PREFIXES = [
  "/hosgeldin",
  "/hesabi-tamamla",
  "/giris",
  "/kayit",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/sartlar",
  "/gizlilik",
  "/topluluk-kurallari",
  "/cerezler",
] as const;

export function GenreOnboardingGate() {
  const { data } = authClient.useSession();
  const pathname = usePathname();
  const router = useRouter();
  const userId = data?.user?.id ?? null;

  useEffect(() => {
    if (!userId) return;
    if (EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return;
    }

    let cancelled = false;
    fetch("/api/onboarding/turler", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { completed?: boolean } | null) => {
        if (!cancelled && payload && payload.completed === false) router.replace("/hosgeldin");
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [userId, pathname, router]);

  return null;
}
