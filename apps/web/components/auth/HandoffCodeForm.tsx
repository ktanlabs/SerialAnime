"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ClipboardPaste, Loader2 } from "lucide-react";

/**
 * Uygulamada girişi elle tamamlama.
 *
 * Google girişi tarayıcıda biter; tarayıcı uygulamayı açamazsa kullanıcı ekrandaki kodu buraya
 * yapıştırır. Kod tek kullanımlıktır ve 5 dakika yaşar.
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

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setCode(text.trim());
    } catch {
      /* pano izni yoksa kullanıcı elle yapıştırır */
    }
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3">
      <label htmlFor="handoff-code" className="text-sm font-semibold">
        Giriş kodu
      </label>
      <div className="flex items-center gap-2">
        <input
          id="handoff-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Kodu buraya yapıştır"
          aria-invalid={error ? true : undefined}
          className="field h-12 min-w-0 flex-1 font-mono text-sm"
        />
        <button
          type="button"
          onClick={() => void paste()}
          aria-label="Panodan yapıştır"
          title="Panodan yapıştır"
          className="press grid h-12 w-12 shrink-0 place-items-center rounded-control border border-border bg-secondary text-foreground transition-colors hover:bg-accent"
        >
          <ClipboardPaste className="size-4" aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Tarayıcıdaki sayfada yazan kodu kopyalayıp buraya yapıştır. Kod 5 dakika geçerlidir.
        </p>
      )}
      <button
        type="submit"
        disabled={busy || code.trim().length === 0}
        className="press mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-primary text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-55"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        {busy ? "Giriş yapılıyor…" : "Kodla giriş yap"}
      </button>
    </form>
  );
}
