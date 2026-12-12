"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";
import { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck, TriangleAlert, Tv } from "lucide-react";

const ERRORS: Record<string, string> = {
  unauthorized: "Onaylamak için giriş yapmalısın.",
  no_session: "Oturum çerezi bulunamadı. Çıkıp yeniden giriş yap.",
  not_found: "Bu eşleştirme bulunamadı. TV'de yeni kod oluştur.",
  expired: "Kodun süresi doldu. TV'de yeni kod oluştur.",
  already: "Bu kod zaten kullanıldı. TV'de yeni kod oluştur.",
};

/** Kalan süre: "9:41" gibi dakika:saniye. Süre dolduysa 0:00. */
function formatRemaining(remainingMs: number) {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Telefon tarafı: QR'ı açan kullanıcı TV'ye giriş izni verir.
 * Onay, kullanıcının kendi oturum çerezini eşleştirmeye yazar; TV birkaç saniye içinde alır.
 */
export function PairApprove({
  secret,
  username,
  deviceLabel,
  expiresAt,
}: {
  secret: string;
  username: string;
  /** TV'nin kendini tanıttığı etiket; kayıtta yoksa null. */
  deviceLabel?: string | null;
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
    // Saniye hassasiyeti: kodun ne zaman düşeceği görünür olsun. Sayfa kapalıyken sayaç durur.
    const timer = window.setInterval(tick, 1_000);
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
    <div className="flex flex-col gap-4 rounded-surface border bg-card p-5 shadow-surface sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-surface bg-accent-soft text-primary">
          <Tv className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Cihaz eşleştirme
          </p>
          <h1 className="mt-0.5 text-lg leading-tight font-semibold tracking-[-0.02em]">
            TV&apos;ye giriş izni
          </h1>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        TV&apos;de SerialAnime&apos;i bu hesabınla açmak üzeresin. Onaylarsan bu cihazdaki
        oturumun TV&apos;ye aktarılır.
      </p>

      {/* Onaydan önce neyin onaylandığı: hesap ve isteyen cihaz (sunucudaki kayıttan). */}
      <dl className="divide-y divide-border/60 border-y border-border/60 text-sm">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="shrink-0 text-muted-foreground">Hesap</dt>
          <dd className="min-w-0 truncate text-right font-semibold">@{username}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="shrink-0 text-muted-foreground">İsteyen cihaz</dt>
          <dd className="min-w-0 truncate text-right font-medium">{deviceLabel ?? "TV uygulaması"}</dd>
        </div>
      </dl>

      {/* Süre: bitiş zamanı sunucudan geldiği için saniye saniye işler. */}
      <div className="flex items-center justify-between gap-3 rounded-control bg-muted/50 px-3 py-2 text-sm">
        <span className="text-muted-foreground">Kodun geçerliliği</span>
        <span
          aria-hidden="true"
          className={
            expired
              ? "font-semibold text-destructive"
              : "font-mono font-semibold tabular-nums text-foreground"
          }
        >
          {expired ? "Doldu" : formatRemaining(remainingMs)}
        </span>
      </div>
      <p aria-live="polite" className="sr-only">
        {expired
          ? "Kodun süresi doldu. TV'de yeni bir kod oluştur."
          : `Kodun süresi yaklaşık ${remainingMinutes} dakika içinde dolacak.`}
      </p>

      <ul className="flex flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
        {[
          "TV'de izleme ilerlemen ve listelerin bu hesaba kaydedilir.",
          "Kod tek kullanımlıktır; yalnızca bir kez onaylanabilir.",
          "TV'de \"çıkış yap\" dediğinde o cihazdaki oturum biter.",
        ].map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-border" />
            <span>{line}</span>
          </li>
        ))}
      </ul>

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
          type="button"
          onClick={() => void approve()}
          disabled={state === "sending" || expired}
          className={cn(buttonVariants({ size: "default" }), "h-12 disabled:opacity-60")}
        >
          {state === "sending" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="size-4" aria-hidden="true" />
          )}
          {expired
            ? "Kodun süresi doldu"
            : state === "sending"
              ? "Onaylanıyor…"
              : state === "error"
                ? "Tekrar dene"
                : "Onayla ve TV'de aç"}
        </button>
        <div className="flex items-center justify-center gap-1 text-sm">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-control px-2 font-medium text-muted-foreground hover:text-foreground"
          >
            Vazgeç
          </Link>
          <span aria-hidden="true" className="text-border">
            ·
          </span>
          <Link
            href="/giris"
            className="inline-flex min-h-11 items-center rounded-control px-2 font-medium text-muted-foreground hover:text-foreground"
          >
            Hesap değiştir
          </Link>
        </div>
      </div>
    </div>
  );
}
