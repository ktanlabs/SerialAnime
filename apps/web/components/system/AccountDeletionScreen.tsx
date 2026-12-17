"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarClock, Loader2, LogOut, Trash2, Undo2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LocalTime } from "@/components/calendar/LocalTime";
import { authClient } from "@/lib/auth/auth-client";

const DELETE_CONFIRMATION = "HESABIMI SIL";

interface AccountDeletionScreenProps {
  /** Sunucudan gelen planlanan kalıcı silme anı (ISO). */
  scheduledAt?: string | null;
}

function remainingLabel(scheduledAt: string | null | undefined): string | null {
  if (!scheduledAt) return null;
  // scheduledAt zaten bitiş anı: kalan süre, şimdiden bitişe kadardır.
  const diff = new Date(scheduledAt).getTime() - Date.now();
  if (diff <= 0) return null;
  const totalMinutes = Math.floor(diff / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} gün`);
  if (hours > 0) parts.push(`${hours} saat`);
  if (days === 0) parts.push(`${minutes} dakika`);
  return parts.join(" ");
}

/**
 * Silme talebi oluşturulmuş hesap için tam ekran. Oturum kapatıldığı için kullanıcı yeniden
 * giriş yaptığında bu ekranla karşılaşır: kalan süreyi ve planlanan tarihi görür, talebi
 * iptal edebilir ya da hesabını hemen kalıcı olarak silebilir.
 */
export function AccountDeletionScreen({ scheduledAt = null }: AccountDeletionScreenProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<"cancel" | "finalize" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [, setTick] = useState(0);
  const remaining = remainingLabel(scheduledAt);

  // Kalan süre dakika dakika tazelenir; ekran açıkken bilgi bayatlamaz.
  useEffect(() => {
    if (!scheduledAt) return;
    const timer = window.setInterval(() => {
      if (!remainingLabel(scheduledAt)) window.location.reload();
      else setTick((value) => value + 1);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [scheduledAt]);

  async function cancelRequest() {
    setBusy("cancel");
    setError(null);
    try {
      const response = await fetch("/api/account/delete", { method: "DELETE" });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {
      setError("Silme talebi iptal edilemedi. Bağlantını kontrol edip tekrar dene.");
      setBusy(null);
    }
  }

  async function finalize() {
    if (typed.trim().toLocaleUpperCase("tr") !== DELETE_CONFIRMATION) return;
    setBusy("finalize");
    setError(null);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: typed, finalize: true }),
      });
      if (!response.ok) throw new Error();
      await authClient.signOut().catch(() => undefined);
      router.push("/");
      router.refresh();
    } catch {
      setError("Hesap silinemedi. Tekrar dene.");
      setBusy(null);
      setConfirmOpen(false);
    }
  }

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
            <Trash2 className="size-8" />
          </span>
          <div>
            <p className="kicker justify-center text-destructive">Hesap durumu</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Hesabın silinme sürecinde
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Hesabın şu an silinme sürecinde. Bu sırada siteyi normal şekilde kullanamazsın.
              Talebini iptal edersen hesabın kaldığı yerden açılır; süre dolduğunda hesabın
              kalıcı olarak silinir ve geçmiş içeriklerde adın “Silinen Kullanıcı” olur.
            </p>
          </div>

          <dl className="w-full divide-y divide-border overflow-hidden rounded-surface border border-border bg-muted/40 text-left">
            <div className="flex items-start gap-2.5 px-4 py-3">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                  Kalan süre
                </dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {remaining ? remaining : "Süre doldu, hesap kapatılıyor…"}
                </dd>
              </div>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Planlanan silinme
              </dt>
              <dd className="mt-0.5 text-sm font-medium">
                {scheduledAt ? <LocalTime iso={scheduledAt} mode="datetime" /> : "Belirtilmedi"}
              </dd>
            </div>
          </dl>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void cancelRequest()}
              disabled={busy !== null}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy === "cancel" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Undo2 className="size-4" aria-hidden="true" />
              )}
              Silme talebini iptal et
            </button>
            <button
              type="button"
              onClick={() => {
                setTyped("");
                setConfirmOpen(true);
              }}
              disabled={busy !== null}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-destructive px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Hesabı hemen sil
            </button>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Çıkış yap
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Hesabını kalıcı olarak sil?"
        description={
          <span className="flex flex-col gap-2">
            <span>Bu işlem geri alınamaz. Onaylamak için aşağıdaki ifadeyi yaz.</span>
            <span className="font-mono text-sm font-semibold text-foreground">{DELETE_CONFIRMATION}</span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-label="Silme onayı"
              className="h-11 rounded-control border border-border bg-background px-3 text-base outline-none focus:border-ring"
            />
          </span>
        }
        confirmLabel="Kalıcı olarak sil"
        pending={busy === "finalize"}
        onConfirm={() => void finalize()}
      />
    </main>
  );
}
