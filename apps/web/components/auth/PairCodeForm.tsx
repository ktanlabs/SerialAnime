"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";
import { useState } from "react";
import { Check, Loader2, ShieldCheck, TriangleAlert, Tv } from "lucide-react";

const ERRORS: Record<string, string> = {
  unauthorized: "Onaylamak için giriş yapmalısın.",
  no_session: "Oturum çerezi bulunamadı. Çıkıp yeniden giriş yap.",
  not_found: "Bu kodla bekleyen bir eşleştirme yok. TV'de yeni kod oluştur.",
  expired: "Kodun süresi doldu. TV'de yeni kod oluştur.",
  already: "Bu kod zaten kullanıldı. TV'de yeni kod oluştur.",
  invalid_secret: "6 haneli kodu gir.",
};

/**
 * Kodla TV eşleştirme.
 *
 * QR okutamayan kullanıcı, TV ekranındaki 6 haneli kodu buraya yazar. Onay, kullanıcının kendi
 * oturum çerezini eşleştirmeye yazar; TV birkaç saniye içinde aynı oturumla açılır.
 * Kodun ömrü arayüzde sabit yazılmaz: sunucudaki eşleştirme kaydından gelen dakika sayısıdır.
 */
export function PairCodeForm({ username, ttlMinutes }: { username: string; ttlMinutes: number }) {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function approve(event: React.FormEvent) {
    event.preventDefault();
    const value = code.replace(/\D/g, "").slice(0, 6);
    if (value.length !== 6) {
      setError("6 haneli kodu gir.");
      return;
    }
    setState("sending");
    setError(null);
    try {
      const response = await fetch("/api/pair/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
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
      <div className="flex flex-col items-center gap-3 rounded-surface border bg-card px-5 py-9 text-center shadow-surface sm:px-6">
        <span className="grid size-12 place-items-center rounded-surface bg-success/15 text-success">
          <Check className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-lg font-semibold tracking-[-0.02em]">TV&apos;ye giriş izni verildi</h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          TV birkaç saniye içinde <strong className="font-semibold text-foreground">@{username}</strong>{" "}
          hesabıyla açılacak. Bu pencereyi kapatabilirsin.
        </p>
        <Link
          href="/"
          className="mt-1 inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-primary hover:underline"
        >
          Ana sayfaya dön
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={approve}
      className="flex flex-col gap-4 rounded-surface border bg-card p-5 shadow-surface sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-surface bg-accent-soft text-primary">
          <Tv className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Cihaz eşleştirme
          </p>
          <h1 className="mt-0.5 text-lg leading-tight font-semibold tracking-[-0.02em]">
            TV&apos;yi hesabına bağla
          </h1>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        TV uygulamasında görünen 6 haneli kodu yaz. Onayladığında TV,{" "}
        <strong className="font-semibold text-foreground">@{username}</strong> hesabınla giriş
        yapar.
      </p>

      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3 text-xs font-semibold text-muted-foreground">
          <span>TV&apos;deki kod</span>
          <span className="tabular-nums">{code.length}/6</span>
        </span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          aria-label="TV'deki 6 haneli kod"
          autoFocus
          className="h-14 rounded-surface border border-border bg-background text-center font-mono text-2xl font-bold tracking-[0.4em] text-foreground placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none"
        />
      </label>

      <details className="rounded-control bg-muted/50 px-3 py-2 text-xs leading-relaxed">
        <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          Kodu TV&apos;de nerede bulurum?
        </summary>
        <ol className="mt-1.5 flex flex-col gap-1 pl-4 text-muted-foreground">
          <li className="list-decimal">TV&apos;de SerialAnime uygulamasını aç.</li>
          <li className="list-decimal">Giriş ekranında &quot;Kodla eşleştir&quot;i seç.</li>
          <li className="list-decimal">Ekranda çıkan 6 haneli kodu buraya yaz.</li>
        </ol>
      </details>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={state === "sending" || code.length !== 6}
          className={cn(buttonVariants({ size: "default" }), "h-12 disabled:opacity-60")}
        >
          {state === "sending" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="size-4" aria-hidden="true" />
          )}
          {state === "sending"
            ? "Onaylanıyor…"
            : state === "error"
              ? "Tekrar dene"
              : "Onayla ve TV'de aç"}
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-control text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Vazgeç
        </Link>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Kod tek kullanımlıktır ve yaklaşık {ttlMinutes} dakika içinde geçersiz olur. TV&apos;de
        &quot;çıkış yap&quot; dediğinde o cihazdaki oturum biter.
      </p>
    </form>
  );
}
