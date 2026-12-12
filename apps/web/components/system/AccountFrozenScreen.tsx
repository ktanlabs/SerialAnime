"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LogOut, Snowflake, Sun } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";

/**
 * Dondurulmuş hesap için tam ekran. Hesap silinmemiştir; tek dokunuşla yeniden etkinleştirilir.
 * Kabuk (menüler, akış) gösterilmez.
 */
export function AccountFrozenScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unfreeze() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/account/freeze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frozen: false }),
      });
      if (!response.ok) throw new Error();
      // Kabuk dondurma durumunu açılışta bir kez okur: tam yeniden yükleme gerekir.
      window.location.reload();
    } catch {
      setError("Hesap etkinleştirilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await authClient.signOut().catch(() => undefined);
    router.push("/giris");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <section className="w-full max-w-lg overflow-hidden rounded-surface border bg-card shadow-float">
        <div className="h-1.5 w-full bg-primary/60" aria-hidden="true" />
        <div className="flex flex-col items-center gap-4 p-6 text-center sm:p-9">
          <span
            className="grid size-16 place-items-center rounded-surface bg-accent text-primary"
            aria-hidden="true"
          >
            <Snowflake className="size-8" />
          </span>
          <div>
            <p className="kicker justify-center">Hesap</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Hesabın donduruldu
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Profilin, listelerin ve mesajların olduğu gibi duruyor. Dondurma sırasında kimse sana
              mesaj gönderemez ve gönderilerin akışta görünmez.
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void unfreeze()}
              disabled={busy}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sun className="size-4" aria-hidden="true" />
              )}
              {busy ? "Etkinleştiriliyor…" : "Hesabı yeniden etkinleştir"}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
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
