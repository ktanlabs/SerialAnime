"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, RefreshCw, ShieldCheck, Smartphone, Tv } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface PairingState {
  secret: string;
  userCode: string;
  expiresAt: string;
}

type Status = "loading" | "pending" | "approved" | "expired" | "error";

/** Onaydan sonra çerez görünene kadar kaç kez yoklanır (× 1 sn). */
const CONFIRM_ATTEMPTS = 12;

/**
 * TV giriş ekranı.
 *
 * Oturum telefondan gelir: TV tek kullanımlık kod üretir, kullanıcı telefonundan QR'ı
 * okutur ya da kodu yazar. Onay gelince TV oturum çerezini alır ve sayfayı yeniler.
 *
 * Onaydan sonra oturum doğrulanır: çerez yazılamadıysa ekran sessizce "bağlandı"
 * demez, yeniden dener.
 */
export function TvPairingScreen() {
  const [pairing, setPairing] = useState<PairingState | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);
  const aliveRef = useRef(true);

  const start = useCallback(async () => {
    setStatus("loading");
    setError(null);
    setPairing(null);
    setQrUrl(null);
    try {
      const response = await fetch("/api/pair/start", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("start_failed");
      const data = (await response.json()) as PairingState;
      if (!aliveRef.current) return;
      setPairing(data);
      setStatus("pending");
      const target = `${window.location.origin}/esle/${data.secret}`;
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(target, {
          width: 512,
          margin: 1,
          color: { dark: "#0a0a0d", light: "#ffffff" },
        });
        if (aliveRef.current) setQrUrl(url);
      } catch {
        setQrUrl(null);
      }
    } catch {
      if (!aliveRef.current) return;
      setStatus("error");
      setError("Eşleştirme başlatılamadı. İnternet bağlantısını kontrol et ve tekrar dene.");
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    // Kodu hazırlama isteği efektin gövdesinde değil, ilk boyamadan sonra başlar.
    const timer = window.setTimeout(() => void start(), 0);
    return () => {
      aliveRef.current = false;
      window.clearTimeout(timer);
    };
  }, [start]);

  /* Kalan süre: kullanıcı kodun ne zaman biteceğini görsün. */
  useEffect(() => {
    if (!pairing) return;
    const update = () => {
      const left = Math.max(0, Math.ceil((new Date(pairing.expiresAt).getTime() - Date.now()) / 60_000));
      setMinutesLeft(left);
      if (left === 0) setStatus((current) => (current === "pending" ? "expired" : current));
    };
    update();
    const timer = window.setInterval(update, 15_000);
    return () => window.clearInterval(timer);
  }, [pairing]);

  /* Onay yoklaması + oturum doğrulaması. */
  useEffect(() => {
    if (!pairing || status !== "pending") return;
    let cancelled = false;
    let confirming = false;

    const confirmSession = async (): Promise<boolean> => {
      for (let attempt = 0; attempt < CONFIRM_ATTEMPTS; attempt += 1) {
        if (cancelled) return false;
        try {
          const response = await fetch("/api/auth/get-session", {
            credentials: "include",
            cache: "no-store",
          });
          if (response.ok) {
            const data = (await response.json().catch(() => null)) as { session?: unknown } | null;
            if (data?.session) return true;
          }
        } catch {
          /* ağ hatası: yeniden denenir */
        }
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
      }
      return false;
    };

    const poll = async () => {
      if (cancelled || confirming) return;
      try {
        const response = await fetch("/api/pair/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret: pairing.secret }),
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { status: string };
        if (cancelled || data.status !== "approved") return;

        confirming = true;
        setStatus("approved");
        const ok = await confirmSession();
        if (cancelled) return;
        if (ok) {
          window.location.replace("/");
          return;
        }
        confirming = false;
        setStatus("error");
        setError("Onay alındı ama oturum açılamadı. Yeniden dene.");
      } catch {
        /* ağ hatası: sonraki turda tekrar denenir */
      }
    };

    const timer = window.setInterval(() => void poll(), 2500);
    void poll();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pairing, status]);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-12 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[-18%] h-[52vh] w-[80vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,oklch(from_var(--primary)_l_c_h/0.22),transparent)]" />
        <div className="absolute bottom-[-25%] left-[8%] h-[45vh] w-[55vw] rounded-full bg-[radial-gradient(closest-side,oklch(from_var(--sakura)_l_c_h/0.14),transparent)]" />
      </div>

      <header className="flex flex-col items-center gap-3">
        <span className="flex items-center gap-3">
          <BrandMark className="size-14" />
          <span className="text-left leading-none">
            <span className="block text-[1.6rem] font-extrabold tracking-[-0.03em]">
              Serial<span className="text-sakura">Anime</span>
            </span>
            <span className="mt-1.5 block text-[0.62rem] font-bold uppercase tracking-[0.24em] text-muted-foreground">
              TV sürümü
            </span>
          </span>
        </span>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance">
          Telefonunla giriş yap
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground text-pretty">
          TV&apos;de şifre yazmana gerek yok. Telefonunda zaten açık olan hesabınla bu ekranı
          saniyeler içinde bağla.
        </p>
      </header>

      {status === "loading" ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          <span>Giriş kodu hazırlanıyor…</span>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="flex max-w-md flex-col items-center gap-3">
          <p role="alert" className="text-destructive">
            {error ?? "Bir sorun oldu."}
          </p>
          <button type="button" onClick={() => void start()} className={cn(buttonVariants({ size: "lg" }))}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Yeni kod oluştur
          </button>
          <Link href="/giris" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            Şifreyle giriş yap
          </Link>
        </div>
      ) : null}

      {status === "pending" && pairing ? (
        <div className="flex w-full max-w-4xl flex-col items-center gap-8 md:flex-row md:items-stretch md:justify-center">
          <div className="flex flex-col items-center gap-4 rounded-[2rem] border border-border/70 bg-card/80 p-6 shadow-surface backdrop-blur">
            <div className="rounded-[1.15rem] bg-white p-3 ring-1 ring-black/5">
              {qrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- data URL, boyut sabit
                <img src={qrUrl} alt="Telefonla okutulacak eşleştirme QR kodu" width={240} height={240} />
              ) : (
                <div className="grid size-60 place-items-center text-muted-foreground">
                  <Loader2 className="size-6 animate-spin" aria-hidden="true" />
                </div>
              )}
            </div>
            <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Smartphone className="size-4" aria-hidden="true" />
              Telefonunun kamerasıyla okut
            </p>
          </div>

          <div className="flex max-w-sm flex-col items-center justify-center gap-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
              ya da kodu yaz
            </p>
            <p className="rounded-2xl border border-border/70 bg-background/70 px-6 py-4 font-mono text-6xl font-bold tracking-[0.28em] tabular-nums shadow-surface">
              {pairing.userCode}
            </p>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground text-pretty">
              Telefonunda{" "}
              <span className="font-semibold text-foreground">serialanime.us.ci/esle</span> adresini
              aç, kodu yaz ve onayla.
            </p>
            <Link
              href={`/esle/${pairing.secret}`}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "gap-2")}
            >
              Onay ekranını aç
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            {minutesLeft !== null ? (
              <p className="text-xs text-muted-foreground">
                Kod {minutesLeft > 0 ? `${minutesLeft} dakika` : "birkaç saniye"} geçerli · tek
                kullanımlık
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {status === "approved" ? (
        <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
          <span className="grid size-16 place-items-center rounded-full bg-primary/15 text-primary">
            <ShieldCheck className="size-8" aria-hidden="true" />
          </span>
          <p className="text-lg font-semibold">Hesap bağlandı, açılıyor…</p>
        </div>
      ) : null}

      {status === "expired" ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-amber-500">Kodun süresi doldu.</p>
          <button type="button" onClick={() => void start()} className={cn(buttonVariants({ size: "lg" }))}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Yeni kod oluştur
          </button>
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Tv className="size-4" aria-hidden="true" />
          TV&apos;de kumandayla gezin
        </span>
        <Link href="/giris" className="font-semibold text-foreground underline underline-offset-4">
          Şifreyle giriş yap
        </Link>
      </footer>
    </div>
  );
}
