"use client";

import { useRouter } from "next/navigation";
import { Ban, LogOut, Mail } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";

interface AccountBlockedScreenProps {
  reason: string | null;
  expiresAt: string | null;
  email: string | null;
  username?: string | null;
}

function expiryLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short" });
}

/**
 * Yasaklı hesap için tam ekran. Normal site arayüzü ve API'leri kapalıdır; kullanıcı yalnızca
 * ban türünü, gerekçesini, bitiş tarihini ve itiraz yolunu görür. Geçici banın süresi dolunca
 * sunucu kısıtı kendiliğinden kaldırır.
 */
export function AccountBlockedScreen({ reason, expiresAt, email, username }: AccountBlockedScreenProps) {
  const router = useRouter();
  const until = expiryLabel(expiresAt);
  const permanent = !expiresAt;
  const handle = username?.trim() || null;

  async function signOut() {
    await authClient.signOut().catch(() => undefined);
    router.push("/giris");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <section className="w-full max-w-lg overflow-hidden rounded-surface border border-destructive/25 bg-card shadow-float">
        <div className="h-1.5 w-full bg-destructive" aria-hidden="true" />
        <div className="flex flex-col items-center gap-4 p-6 text-center sm:p-9">
          <span
            className="grid size-16 place-items-center rounded-surface bg-destructive/12 text-destructive"
            aria-hidden="true"
          >
            <Ban className="size-8" />
          </span>
          <div>
            <p className="kicker justify-center text-destructive">Hesap erişimi kapalı</p>
            <h1 className="mt-1 flex flex-wrap items-center justify-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
              <span>Hesabın yasaklandı</span>
              <span className="inline-flex h-6 items-center gap-1 rounded-item bg-destructive/12 px-2 text-[0.68rem] font-semibold text-destructive">
                <Ban className="size-3.5" aria-hidden="true" />
                Banlı
              </span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {handle ? (
                <span className="font-semibold text-foreground">@{handle}</span>
              ) : email ? (
                <span className="font-semibold text-foreground">{email}</span>
              ) : (
                "Bu hesap"
              )}{" "}
              için platform erişimi kaldırıldı. Topluluk kurallarını ihlal ettiği değerlendirilen
              hesaplar bu ekranla karşılaşır; bu sırada site özellikleri kullanılamaz.
            </p>
          </div>

          <dl className="w-full divide-y divide-border overflow-hidden rounded-surface border border-border bg-muted/40 text-left">
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Ban türü
              </dt>
              <dd className="mt-0.5 text-sm font-medium">{permanent ? "Kalıcı ban" : "Geçici ban"}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Gerekçe
              </dt>
              <dd className="mt-0.5 break-words text-sm font-medium">
                {reason?.trim() || "Belirtilmedi"}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Bitiş
              </dt>
              <dd className="mt-0.5 text-sm font-medium">{until ?? "Süresiz (kalıcı)"}</dd>
            </div>
          </dl>

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <a
              href="mailto:destek@serialanime.us.ci?subject=Ban%20itiraz%C4%B1"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <Mail className="size-4" aria-hidden="true" />
              İtiraz et
            </a>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-destructive px-4 text-sm font-semibold text-white"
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
