"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Loader2, Snowflake, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { authClient } from "@/lib/auth/auth-client";

const DELETE_CONFIRMATION = "HESABIMI SIL";

/**
 * Tehlikeli hesap işlemleri: dondurma ve kalıcı silme.
 *
 * Dondurma geri alınabilir ve veri kaybı yoktur. Silme geri alınamaz: kullanıcı ifadeyi birebir
 * yazmadan düğme etkinleşmez. Her ikisi de yalnızca oturum sahibi için çalışır.
 */
export function AccountDangerZone({ frozen }: { frozen: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"freeze" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [typed, setTyped] = useState("");

  async function setFrozen(next: boolean) {
    setBusy("freeze");
    setError(null);
    try {
      const response = await fetch("/api/account/freeze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frozen: next }),
      });
      if (!response.ok) throw new Error();
      // Dondurma durumu kabuğun tam ekranıdır: kabuk durumu açılışta okuduğu için tam yenileme gerekir.
      window.location.reload();
    } catch {
      setError(
        next ? "Hesap dondurulamadı. Tekrar dene." : "Hesap etkinleştirilemedi. Tekrar dene.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function removeAccount() {
    if (typed.trim().toLocaleUpperCase("tr") !== DELETE_CONFIRMATION) return;
    setBusy("delete");
    setError(null);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: typed }),
      });
      if (!response.ok) throw new Error();
      // Sunucu tüm oturumları kapattı; istemci de çıkış yapıp giriş ekranına döner.
      await authClient.signOut().catch(() => undefined);
      router.replace("/giris?silme=1");
      router.refresh();
    } catch {
      setError("Hesap silinemedi. Tekrar dene.");
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-control bg-muted/40 p-3.5">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Snowflake className="size-4 text-primary" aria-hidden="true" />
          Hesabı dondur
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Profilin ve mesajların silinmez; hesabın gizlenir ve istediğin an tek dokunuşla geri
          açılır.
        </p>
        <button
          type="button"
          onClick={() => void setFrozen(!frozen)}
          disabled={busy !== null}
          className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-md bg-background px-3.5 text-sm font-semibold text-foreground disabled:opacity-60"
        >
          {busy === "freeze" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {frozen ? "Dondurmayı kaldır" : "Hesabımı dondur"}
        </button>
      </div>

      <div className="rounded-control bg-destructive/10 p-3.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
          <AlertTriangle className="size-4" aria-hidden="true" />
          Hesap silme talebi oluştur
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Talebi oluşturduktan sonra hesabın kilitlenir. Özel ekrandan talebini iptal edebilir ya da
          hesabını kalıcı olarak silebilirsin.
        </p>
        <button
          type="button"
          onClick={() => {
            setDeleteOpen(true);
            setTyped("");
          }}
          className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-control bg-destructive px-3.5 text-sm font-semibold text-white"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Silme talebi oluştur
        </button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => setDeleteOpen(open)}
        title="Hesap silme talebi oluşturulsun mu?"
        description={
          <span className="flex flex-col gap-2">
            <span>Bu işlem geri alınamaz. Onaylamak için aşağıya HESABIMI SIL yaz.</span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-label="Silme onayı"
              autoCapitalize="characters"
              className="h-11 w-full rounded-md bg-background px-3 text-base outline-none ring-1 ring-border focus:ring-destructive"
            />
          </span>
        }
        confirmLabel="Talep oluştur"
        pending={busy === "delete"}
        onConfirm={() => void removeAccount()}
      />
    </div>
  );
}
