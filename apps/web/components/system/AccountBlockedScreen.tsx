"use client";

import { useRouter } from "next/navigation";
import { Ban, LogOut, Mail } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";

interface AccountBlockedScreenProps {
  reason: string | null;
  expiresAt: string | null;
  email: string | null;
}

function expiryLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short" });
}

/**
 * Yasaklı hesap için tam ekran. Navbar, alt çubuk ve diğer tüm arayüz gizlenir; kullanıcı yalnızca
 * yasağın nedenini, bitiş tarihini ve çıkış seçeneğini görür.
 */
export function AccountBlockedScreen({ reason, expiresAt, email }: AccountBlockedScreenProps) {
  const router = useRouter();
  const until = expiryLabel(expiresAt);

  async function signOut() {
    await authClient.signOut().catch(() => undefined);
    router.push("/giris");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <section className="w-full max-w-lg overflow-hidden rounded-[var(--radius-sheet)] border border-danger/25 bg-surface shadow-float">
        <div className="h-1.5 w-full bg-danger" aria-hidden="true" />
        <div className="flex flex-col items-center gap-4 p-6 text-center sm:p-9">
          <span className="grid size-16 place-items-center rounded-2xl bg-danger/12 text-danger" aria-hidden="true">
            <Ban className="size-8" />
          </span>
          <div>
            <p className="eyebrow justify-center text-danger">Hesap erişimi kapalı</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Banlandınız</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {email ? <span className="font-semibold text-fg">{email}</span> : "Bu hesap"} için platform erişimi
              kaldırıldı. Topluluk kurallarını ihlal ettiği değerlendirilen hesaplar bu ekranla karşılaşır.
            </p>
          </div>

          <dl className="w-full divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2/50 text-left">
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">Gerekçe</dt>
              <dd className="mt-0.5 break-words text-sm font-medium">{reason?.trim() || "Belirtilmedi"}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">Bitiş</dt>
              <dd className="mt-0.5 text-sm font-medium">{until ?? "Kalıcı yasaklama"}</dd>
            </div>
          </dl>

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <a
              href="mailto:destek@serialanime.us.ci?subject=Ban%20itiraz%C4%B1"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg transition-colors hover:bg-surface-2"
            >
              <Mail className="size-4" aria-hidden="true" />
              İtiraz et
            </a>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-danger px-4 text-sm font-semibold text-white"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Çıkış yap
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
