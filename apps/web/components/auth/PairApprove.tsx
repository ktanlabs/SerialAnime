"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck, TriangleAlert, Tv } from "lucide-react";

const ERRORS: Record<string, string> = {
  unauthorized: "Onaylamak için giriş yapmalısın.",
  no_session: "Oturum çerezi bulunamadı. Çıkıp yeniden giriş yap.",
  not_found: "Bu eşleştirme bulunamadı. TV'de yeni kod oluştur.",
  expired: "Kodun süresi doldu. TV'de yeni kod oluştur.",
  already: "Bu kod zaten kullanıldı. TV'de yeni kod oluştur.",
};

/**
 * Telefon tarafı: QR'ı açan kullanıcı TV'ye giriş izni verir.
 * Onay, kullanıcının kendi oturum çerezini eşleştirmeye yazar; TV birkaç saniye içinde alır.
 */
export function PairApprove({
  secret,
  username,
  expiresAt,
}: {
  secret: string;
  username: string;
  /** Sunucudan gelen bitiş zamanı: geri sayım uydurulmaz, gerçek kayıttan okunur. */
  expiresAt: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, new Date(expiresAt).getTime() - Date.now()),
  );

  useEffect(() => {
    const tick = () => setRemainingMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    tick();
    const timer = window.setInterval(tick, 15_000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const expired = remainingMs <= 0;
  const remainingMinutes = Math.ceil(remainingMs / 60_000);

  async function approve() {
    setState("sending");
    setError(null);
    try {
      const response = await fetch("/api/pair/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(ERRORS[data.error ?? ""] ?? "Onaylanamadı. Tekrar dene.");
        setState("error");
        return;
      }
      setState("done");
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-success/15 text-success">
          <Check className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-bold">TV&apos;ye giriş izni verildi</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          TV birkaç saniye içinde hesabınla açılacak. Bu pencereyi kapatabilirsin.
        </p>
        <Link href="/" className="mt-1 text-sm font-semibold text-primary hover:underline">
          Ana sayfaya dön
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-primary">
          <Tv className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">Cihaz eşleştirme</p>
          <h1 className="text-lg font-bold leading-tight">TV&apos;ye giriş izni</h1>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        TV&apos;de SerialAnime&apos;i <strong className="font-semibold text-foreground">@{username}</strong> hesabıyla
        açmak üzeresin. Onaylarsan bu cihazdaki oturumun TV&apos;ye aktarılır.
      </p>

      <ul className="flex flex-col gap-1.5 rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
        <li>• TV&apos;de izleme ilerlemen ve listelerin senin hesabına kaydedilir.</li>
        <li>• TV&apos;de &quot;çıkış yap&quot; dediğinde o cihazdaki oturum biter.</li>
        <li>• Bu kod tek kullanımlıktır; yalnızca bir kez onaylanabilir.</li>
        <li aria-live="polite">
          {expired
            ? "• Kodun süresi doldu. TV'de yeni bir kod oluştur."
            : `• Kod yaklaşık ${remainingMinutes} dakika daha geçerli.`}
        </li>
      </ul>

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void approve()}
          disabled={state === "sending" || expired}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {state === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="size-4" aria-hidden="true" />}
          {expired ? "Kodun süresi doldu" : state === "sending" ? "Onaylanıyor…" : "Onayla ve TV'de aç"}
        </button>
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          Vazgeç
        </Link>
      </div>
    </div>
  );
}
