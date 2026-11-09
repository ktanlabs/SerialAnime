"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth/auth-client";

/** Google ile gelip kaydı tamamlamamış kullanıcıyı `/hesabi-tamamla`ya yönlendirir (sunucu zaten hesabı kimliksiz sayar). */
export function OnboardingGate() {
  const { data } = authClient.useSession();
  const pathname = usePathname();
  const router = useRouter();
  const incomplete = (data?.user as { onboardingCompleted?: boolean } | undefined)?.onboardingCompleted === false;

  useEffect(() => {
    if (incomplete && pathname !== "/hesabi-tamamla" && !pathname.startsWith("/sartlar") && !pathname.startsWith("/gizlilik") && !pathname.startsWith("/topluluk-kurallari")) {
      router.replace("/hesabi-tamamla");
    }
  }, [incomplete, pathname, router]);

  return null;
}
