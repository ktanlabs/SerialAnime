"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Mail } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";

/** Hesap kartı: oturumdaki e-posta ve çıkış. Profil sayfasının sağ sütununda durur. */
export function AccountCard({ email }: { email: string }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 break-all text-sm text-muted-foreground">
        <Mail className="size-4 shrink-0" aria-hidden="true" />
        {email}
      </p>
      <button
        type="button"
        disabled={signingOut}
        onClick={() => {
          setSigningOut(true);
          authClient.signOut({
            fetchOptions: {
              onSuccess: () => {
                router.push("/");
                router.refresh();
              },
              onError: () => setSigningOut(false),
            },
          });
        }}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm font-semibold text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
      >
        <LogOut className="size-4" aria-hidden="true" />
        {signingOut ? "Çıkılıyor…" : "Çıkış yap"}
      </button>
    </div>
  );
}
