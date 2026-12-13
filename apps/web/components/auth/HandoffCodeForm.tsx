"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

/**
 * Uygulamada girişi elle tamamlama.
 *
 * Google girişi tarayıcıda biter; tarayıcı uygulamayı açamazsa kullanıcı ekrandaki
 * kodu buraya yapıştırır. Kod tek kullanımlıktır ve 5 dakika yaşar.
 */
export function HandoffCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/handoff/exchange?code=${encodeURIComponent(value)}`, {
        credentials: "include",
      });
      if (!response.ok) {
        setError("Kod geçersiz ya da süresi dolmuş. Tarayıcıdaki ekrandan yeni kod al.");
        return;
      }
      router.push("/hesabi-tamamla");
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-3">
      <label htmlFor="handoff-code" className="text-sm font-semibold">
        Giriş kodu
      </label>
      <input
        id="handoff-code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Kodu yapıştır"
        className="field h-12 w-full font-mono text-sm"
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy || code.trim() === ""}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        Girişi tamamla
      </button>
    </form>
  );
}
