"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, QrCode, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";

interface Started {
  secret: string;
  userCode: string;
  expiresAt: string;
}

type Phase = "starting" | "ready" | "approved" | "error";

/**
 * TV'de oturum açma: telefondan QR okutup onayla.
 *
 * TV tek kullanımlık anahtar üretir, QR'ı gösterir ve 2,5 saniyede bir sorar. Telefon
 * onayladığında oturum çerezi bu cihaza yazılır; sayfa doğrudan TV görünümüne döner.
 */
export function TvPairing() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("starting");
  const [started, setStarted] = useState<Started | null>(null);
  const [remaining, setRemaining] = useState(0);
  const secretRef = useRef<string | null>(null);

  const begin = useCallback(async () => {
    setPhase("starting");
    setStarted(null);
    secretRef.current = null;
    try {
      const response = await fetch("/api/pair/start", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as Started;
      setStarted(data);
      secretRef.current = data.secret;
      setRemaining(Math.max(0, Math.round((new Date(data.expiresAt).getTime() - Date.now()) / 1000)));
      setPhase("ready");
    } catch {
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    // İlk istek efekt gövdesinde değil, bir sonraki turda başlar (cascading render yok).
    const timer = window.setTimeout(() => void begin(), 0);
    return () => window.clearTimeout(timer);
  }, [begin]);

  // Geri sayım.
  useEffect(() => {
    if (phase !== "ready" || !started) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((new Date(started.expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(left);
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [phase, started]);

  // Onay yoklaması.
  useEffect(() => {
    if (phase !== "ready") return;
    let alive = true;
    const timer = window.setInterval(async () => {
      const secret = secretRef.current;
      if (!secret || !alive) return;
      try {
        const response = await fetch("/api/pair/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret }),
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as { status?: string };
        if (!alive) return;
        if (data.status === "approved") {
          setPhase("approved");
          window.clearInterval(timer);
          window.setTimeout(() => {
            router.replace("/tv");
            router.refresh();
          }, 900);
        } else if (data.status === "expired") {
          setPhase("ready");
          setStarted((current) => (current ? { ...current, expiresAt: new Date(0).toISOString() } : current));
        }
      } catch {
        /* ağ hatası: bir sonraki turda yeniden denenir */
      }
    }, 2_500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [phase, router]);

  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, "0");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 rounded-3xl border border-white/10 bg-[#0b1220] px-6 py-10 text-white shadow-[0_30px_90px_-50px_rgba(56,189,248,0.45)]">
      <div className="flex w-full items-center gap-3">
        <Link
          href="/tv"
          data-tv-focus
          className="press inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/70 hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          TV görünümü
        </Link>
        <span className="ml-auto text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white/40">
          Cihaz eşleştirme
        </span>
      </div>

      <div className="text-center">
        <h1 className="text-balance text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">Telefonunla giriş yap</h1>
        <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-relaxed text-white/60">
          Telefonunda SerialAnime&apos;i aç, kamerayı QR&apos;a tut ve onayla. Bu TV senin hesabınla giriş yapar;
          kaldığın yer, listeler ve mesajlar olduğu gibi gelir.
        </p>
      </div>

      {phase === "starting" ? (
        <div className="grid size-64 place-items-center rounded-2xl bg-white/5" role="status" aria-live="polite">
          <span className="flex flex-col items-center gap-3 text-white/70">
            <Loader2 className="size-7 animate-spin" aria-hidden="true" />
            <span className="text-sm font-medium">Kod hazırlanıyor…</span>
          </span>
        </div>
      ) : phase === "error" ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-6 py-8 text-center">
          <TriangleAlert className="size-7 text-destructive" aria-hidden="true" />
          <p className="text-sm font-semibold">Eşleştirme başlatılamadı.</p>
          <button
            type="button"
            onClick={() => void begin()}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-slate-900"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Tekrar dene
          </button>
        </div>
      ) : phase === "approved" ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-8 py-10 text-center">
          <Check className="size-8 text-emerald-400" aria-hidden="true" />
          <p className="text-lg font-bold">Giriş yapıldı</p>
          <p className="text-sm text-white/60">TV görünümüne yönlendiriliyorsun…</p>
        </div>
      ) : started ? (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG QR */}
            <img
              src={`/api/tv/qr?path=${encodeURIComponent(`/esle/${started.secret}`)}`}
              alt="Telefonla taranacak eşleştirme QR kodu"
              width={320}
              height={320}
              className="size-56 sm:size-64"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="size-4" aria-hidden="true" />
              QR okutulamıyorsa: <strong className="font-bold tracking-[0.2em] text-white">{started.userCode}</strong>
            </span>
            <span className={remaining > 0 ? "tabular-nums" : "font-semibold text-amber-300"}>
              {remaining > 0 ? `${minutes}:${seconds} geçerli` : "Süre doldu — yeni kod al"}
            </span>
          </div>

          {remaining === 0 ? (
            <button
              type="button"
              onClick={() => void begin()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-slate-900"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Yeni kod
            </button>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-xs text-white/40">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Onay bekleniyor…
            </p>
          )}
        </div>
      ) : null}

      <p className="flex max-w-md items-start gap-2 text-left text-[0.7rem] leading-relaxed text-white/40">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Anahtar tek kullanımlıktır ve 10 dakika içinde geçersiz olur. Onaylamazsan hiçbir şey aktarılmaz.
      </p>
    </div>
  );
}
