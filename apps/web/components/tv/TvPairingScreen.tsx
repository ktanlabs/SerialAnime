"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, ShieldCheck, Tv } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface PairingState {
  secret: string;
  userCode: string;
  expiresAt: string;
}

export function TvPairingScreen() {
  const [pairing, setPairing] = useState<PairingState | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "pending" | "approved" | "expired" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const retryRef = useRef<HTMLButtonElement | null>(null);

  async function start() {
    setStatus("loading");
    setError(null);
    setPairing(null);
    setQrUrl(null);
    try {
      const response = await fetch("/api/pair/start", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("start_failed");
      const data = (await response.json()) as {
        secret: string;
        userCode: string;
        expiresAt: string;
      };
      setPairing(data);
      setStatus("pending");
      const target = `${window.location.origin}/esle/${data.secret}`;
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(target, { width: 256, margin: 1 });
        setQrUrl(url);
      } catch {
        setQrUrl(null);
      }
    } catch {
      setStatus("error");
      setError("Eşleştirme başlatılamadı. Tekrar dene.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, []);

  // Süresi dolan kodu birkaç saniye sonra otomatik yenile.
  useEffect(() => {
    if (status !== "expired") return;
    const timer = window.setTimeout(() => void start(), 3000);
    return () => window.clearTimeout(timer);
  }, [status]);

  // Hata veya expired durumunda yeniden dene düğmesine odaklan.
  useEffect(() => {
    if (status === "error" || status === "expired") retryRef.current?.focus();
  }, [status]);

  // Kodun kalan süresini her saniye güncelle; süresi dolunca durumu expired yap.
  useEffect(() => {
    if (!pairing || status !== "pending") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRemaining(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((new Date(pairing.expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) setStatus("expired");
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pairing, status]);

  useEffect(() => {
    if (!pairing || status !== "pending") return;
    let alive = true;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch("/api/pair/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret: pairing.secret }),
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { status: string };
        if (!alive) return;
        if (data.status === "approved") {
          setStatus("approved");
          window.setTimeout(() => window.location.reload(), 800);
        } else if (data.status === "expired") {
          setStatus("expired");
        }
      } catch {
        /* no-op */
      }
    }, 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [pairing, status]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-10 text-center">
      <div className="flex flex-col items-center gap-3">
        <span className="grid size-16 place-items-center rounded-surface bg-accent-soft text-primary">
          <Tv className="size-8" aria-hidden="true" />
        </span>
        <h1 className="text-3xl font-bold tracking-tight">SerialAnime TV</h1>
        <p className="max-w-xl text-base text-muted-foreground">
          Hesabını bağlamak için telefonundan QR kodu okut veya ekrandaki kodu yaz.
        </p>
      </div>

      {status === "loading" ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          <span>Eşleştirme başlatılıyor…</span>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-destructive">{error}</p>
          <button ref={retryRef} type="button" onClick={() => void start()} className={cn(buttonVariants({ size: "lg" }))}>
            Tekrar dene
          </button>
        </div>
      ) : null}

      {status === "pending" && pairing ? (
        <div className="flex flex-col items-center gap-6">
          <div className="rounded-surface border bg-card p-4 shadow-surface">
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl} alt="Eşleştirme QR kodu" width={256} height={256} />
            ) : (
              <div className="grid size-64 place-items-center text-muted-foreground">
                <Loader2 className="size-6 animate-spin" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Veya bu kodu yaz
            </p>
            <p className="font-mono text-5xl font-bold tracking-[0.3em]">{pairing.userCode}</p>
            {remaining !== null ? (
              <p className="text-sm text-muted-foreground">
                Kod {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")} içinde geçersiz olur.
              </p>
            ) : null}
          </div>
          <p className="max-w-md text-sm text-muted-foreground">
            Telefonunda{" "}
            <Link href={`/esle/${pairing.secret}`} className="font-semibold text-primary hover:underline">
              eşleştirme sayfası
            </Link>{" "}
            açılır. Kod tek kullanımlıktır.
          </p>
        </div>
      ) : null}

      {status === "approved" ? (
        <div className="flex items-center gap-2 text-success">
          <ShieldCheck className="size-6" aria-hidden="true" />
          <span className="text-lg font-semibold">Hesap bağlandı, açılıyor…</span>
        </div>
      ) : null}

      {status === "expired" ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-amber-500">Kodun süresi doldu.</p>
          <button ref={retryRef} type="button" onClick={() => void start()} className={cn(buttonVariants({ size: "lg" }))}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Yeni kod oluştur
          </button>
        </div>
      ) : null}
    </div>
  );
}