"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, QrCode, Tv } from "lucide-react";
import { PAIRING_CODE_LENGTH, normalizePairingCode, parsePairingTarget } from "@serialanime/shared";

/**
 * TV eşleştirme: QR okutma ya da TV'de görünen 6 haneli kod.
 *
 * Okutulan QR ASLA otomatik onaylanmaz: yalnızca aynı origin'deki `/esle/<secret>` adresi kabul
 * edilir ve kullanıcıdan açık onay istenir (oturum çerezi TV'ye aktarılır).
 */

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError: "Kamera izni verilmedi. İzin verebilir ya da TV'deki kodu yazabilirsin.",
  NotFoundError: "Kamera bulunamadı. TV'deki 6 haneli kodu yazabilirsin.",
  NotReadableError: "Kamera başka bir uygulama tarafından kullanılıyor.",
};

const APPROVE_ERRORS: Record<string, string> = {
  not_found: "Eşleştirme bulunamadı. TV'de yeni bir kod oluştur.",
  expired: "Kodun süresi dolmuş. TV'de yeni bir kod oluştur.",
  already: "Bu eşleştirme zaten onaylanmış. TV uygulamasını yeniden başlat.",
  no_session: "Oturum bulunamadı. Sayfayı yenileyip giriş yaptıktan sonra tekrar dene.",
};

export function DevicePairing() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const [scanning, setScanning] = useState(false);
  const [pendingSecret, setPendingSecret] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopScan = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  // Sayfadan çıkarken kamera açık kalmasın.
  useEffect(() => stopScan, [stopScan]);

  async function startScan() {
    setError(null);
    setNotice(null);
    setPendingSecret(null);

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
      .BarcodeDetector;
    if (!Detector) {
      setManualOpen(true);
      setError("Bu tarayıcı QR okumayı desteklemiyor. TV'de görünen 6 haneli kodu yazabilirsin.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }

      const detector = new Detector({ formats: ["qr_code"] });
      timerRef.current = window.setInterval(() => {
        const element = videoRef.current;
        if (!element || element.readyState < 2) return;
        void detector
          .detect(element)
          .then((barcodes) => {
            for (const barcode of barcodes) {
              const parsed = parsePairingTarget(barcode.rawValue, window.location.origin);
              if (parsed) {
                stopScan();
                setPendingSecret(parsed.secret);
                return;
              }
            }
          })
          .catch(() => undefined);
      }, 400);
    } catch (cause) {
      stopScan();
      setManualOpen(true);
      const name = cause instanceof DOMException ? cause.name : "";
      setError(CAMERA_ERRORS[name] ?? "Kameraya erişilemedi. TV'deki kodu yazabilirsin.");
    }
  }

  async function approve(payload: { secret?: string; code?: string }) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/pair/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError((data.error && APPROVE_ERRORS[data.error]) || "Eşleştirme onaylanamadı.");
        return;
      }
      setPendingSecret(null);
      setCode("");
      setNotice("TV hesabına bağlandı. Birkaç saniye içinde açılır.");
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  const typedCode = normalizePairingCode(code);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-primary"
          aria-hidden="true"
        >
          <Tv className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">TV&apos;yi bağla</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            TV uygulamasında <strong className="font-semibold">Bağlantı</strong> ekranını aç. QR kodu
            okutabilir ya da ekrandaki {PAIRING_CODE_LENGTH} haneli kodu yazabilirsin. Onayladığında
            bu tarayıcıdaki oturumun TV&apos;ye aktarılır.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void startScan()}
          disabled={scanning || busy}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          <QrCode className="size-4" aria-hidden="true" />
          QR kod okut
        </button>
        {scanning ? (
          <button
            type="button"
            onClick={stopScan}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3.5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Camera className="size-4" aria-hidden="true" />
            Taramayı durdur
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setManualOpen((open) => !open)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3.5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Kodla bağla
          </button>
        )}
      </div>

      <video
        ref={videoRef}
        muted
        playsInline
        aria-label="QR kod taraması"
        className={
          scanning
            ? "aspect-video w-full max-w-sm rounded-xl bg-black object-cover ring-1 ring-border"
            : "hidden"
        }
      />

      {pendingSecret ? (
        <div className="rounded-xl border border-primary/40 bg-accent-soft/60 p-3.5">
          <p className="text-sm font-semibold">Bu TV hesabına bağlanacak</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Eşleştirme kodu: <span className="font-mono text-foreground">…{pendingSecret.slice(-6)}</span>{" "}
            · Yalnızca kendi televizyonundaysa onayla. Onaydan sonra TV, hesabına erişebilir.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void approve({ secret: pendingSecret })}
              disabled={busy}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              Onayla
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingSecret(null);
                setNotice(null);
              }}
              disabled={busy}
              className="h-10 rounded-lg px-3.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : null}

      {manualOpen ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (typedCode) void approve({ code: typedCode });
          }}
          className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5"
        >
          <label htmlFor="pairing-code" className="text-sm font-semibold">
            TV&apos;deki kod
          </label>
          <div className="flex gap-2">
            <input
              id="pairing-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={PAIRING_CODE_LENGTH + 3}
              placeholder="123456"
              aria-describedby="pairing-code-help"
              className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 font-mono text-base tracking-[0.3em] outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={!typedCode || busy}
              className="h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {busy ? "Onaylanıyor…" : "Onayla"}
            </button>
          </div>
          <p id="pairing-code-help" className="text-xs text-muted-foreground">
            Kod {PAIRING_CODE_LENGTH} hanelidir ve 10 dakika içinde kullanılmalıdır.
          </p>
        </form>
      ) : null}

      {notice ? (
        <p role="status" className="text-sm font-semibold text-success">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
