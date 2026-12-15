"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { closeExternalBrowser, isNativeApp, openExternalUrl } from "@/lib/platform/capacitor";

interface SocialAuthProps {
  googleEnabled: boolean;
  /** `login`: Google + geçiş anahtarı. `signup`: yalnızca Google (geçiş anahtarı mevcut hesaba eklenir). */
  mode: "login" | "signup";
}

const buttonClass =
  "flex h-12 w-full items-center justify-center gap-2 rounded-md bg-muted/50 font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 11z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"
      />
    </svg>
  );
}

function subscribePasskeySupport() {
  return () => undefined;
}

function hasPasskeySupport() {
  return typeof window !== "undefined" && "PublicKeyCredential" in window;
}

/** "Google ile devam et" ve "Geçiş anahtarıyla giriş yap" düğmeleri. */
export function SocialAuth({ googleEnabled, mode }: SocialAuthProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<"google" | "passkey" | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Uygulama içinde Google yönlendirmesi sistem tarayıcısında açıldı. */
  const [handoff, setHandoff] = useState(false);
  /** Tarayıcıdaki girişin uygulamaya kendiliğinden geçmesi bekleniyor. */
  const [waiting, setWaiting] = useState(false);
  const pollRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current);
    },
    [],
  );
  const passkeySupported = useSyncExternalStore(
    subscribePasskeySupport,
    hasPasskeySupport,
    () => false,
  );

  const showPasskey = mode === "login" && passkeySupported;
  if (!googleEnabled && !showPasskey) return null;

  async function google() {
    setBusy("google");
    setError(null);
    try {
      /*
       * Native uygulama: Google, gömülü WebView'da girişe izin vermez. Yönlendirme sistem
       * tarayıcısında açılır.
       *
       * Tarayıcı çerezleri uygulamanın WebView çerezlerinden ayrıdır: tarayıcıda açılan oturum
       * uygulamaya kendiliğinden geçmez. Bu yüzden dönüş iki yolla tamamlanır:
       *  1. Derin bağlantı (`com.serialanime.app://auth/handoff?code=…`) → NativeDeepLinkHandler,
       *  2. derin bağlantı açılmazsa ekrandaki kod → `/auth/kod`.
       */
      if (isNativeApp()) {
        /*
         * Kod kopyalamadan giriş: tarayıcı açılmadan tek kullanımlık bir anahtar üretilir
         * (`/api/pair/start`). Akış sistem tarayıcısında `/auth/google?d=…` ile başlar;
         * OAuth durum çerezi de tarayıcıya yazılır (WebView'da yazılırsa geri dönüşte
         * bulunamaz). Giriş bitince `/auth/handoff?d=…` oturumu anahtara yazar. Uygulama
         * anahtarı yoklar ve oturumu kendisi alır. Derin bağlantı ve kod yalnızca yedek.
         */
        const secret = await startHandoffKey();
        const target = new URL("/auth/google", window.location.origin);
        if (secret) target.searchParams.set("d", secret);
        if (secret) pollHandoff(secret);
        setWaiting(Boolean(secret));
        setHandoff(true);
        setBusy(null);
        await openExternalUrl(target.toString());
        return;
      }

      /*
       * Tek yönlendirme adresi: `/hesabi-tamamla`. Bu sayfa hesabı zaten tamamlanmışsa ana sayfaya
       * gönderir; yeni Google hesabında ise kullanıcı adı + doğum tarihi akışını açar. Böylece
       * `newUserCallbackURL` desteğine bağlı kalmadan yeni ve mevcut kullanıcı doğru yere düşer.
       */
      const { error: authError } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/hesabi-tamamla",
        errorCallbackURL: "/giris?google=hata",
      });
      if (authError) throw new Error();
    } catch {
      setError("Google ile giriş başlatılamadı. Tekrar dene.");
      setBusy(null);
    }
  }

  /** Uygulamanın tarayıcıdaki girişi alması için tek kullanımlık anahtar. */
  async function startHandoffKey(): Promise<string | null> {
    try {
      const response = await fetch("/api/pair/start", { method: "POST", cache: "no-store" });
      if (!response.ok) return null;
      const data = (await response.json()) as { secret?: string };
      return typeof data.secret === "string" && data.secret ? data.secret : null;
    } catch {
      return null;
    }
  }

  /** Onaylanan oturumu yoklar, çerezi alır ve hesap tamamlama ekranına geçer. */
  function pollHandoff(secret: string) {
    if (pollRef.current !== null) window.clearInterval(pollRef.current);
    const startedAt = Date.now();
    pollRef.current = window.setInterval(async () => {
      if (Date.now() - startedAt > 5 * 60_000) {
        if (pollRef.current !== null) window.clearInterval(pollRef.current);
        pollRef.current = null;
        setWaiting(false);
        return;
      }
      try {
        const response = await fetch("/api/pair/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret }),
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { status?: string };
        if (data.status !== "approved") return;

        const sessionResponse = await fetch("/api/auth/get-session", {
          credentials: "include",
          cache: "no-store",
        });
        if (!sessionResponse.ok) return;
        const sessionData = (await sessionResponse.json().catch(() => null)) as {
          session?: unknown;
        } | null;
        if (!sessionData?.session) return;

        if (pollRef.current !== null) window.clearInterval(pollRef.current);
        pollRef.current = null;
        setWaiting(false);
        await closeExternalBrowser();
        router.push("/hesabi-tamamla");
        router.refresh();
      } catch {
        /* ağ hatası: sonraki turda tekrar denenir */
      }
    }, 2000);
  }

  async function passkey() {
    setBusy("passkey");
    setError(null);
    try {
      const { error: authError } = await authClient.signIn.passkey();
      if (authError) {
        setError(
          "Geçiş anahtarıyla giriş yapılamadı. Bu cihazda kayıtlı bir geçiş anahtarın yoksa önce şifrenle giriş yapıp Ayarlar'dan ekleyebilirsin.",
        );
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Geçiş anahtarıyla giriş yapılamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        veya
        <span className="h-px flex-1 bg-line" />
      </div>
      {googleEnabled ? (
        <button
          type="button"
          onClick={() => void google()}
          disabled={busy !== null}
          className={buttonClass}
        >
          <GoogleMark />
          {busy === "google"
            ? "Yönlendiriliyor…"
            : mode === "login"
              ? "Google ile giriş yap"
              : "Google ile devam et"}
        </button>
      ) : null}
      {showPasskey ? (
        <button
          type="button"
          onClick={() => void passkey()}
          disabled={busy !== null}
          className={buttonClass}
        >
          <KeyRound className="size-5" aria-hidden="true" />
          {busy === "passkey" ? "Doğrulanıyor…" : "Geçiş anahtarıyla giriş yap"}
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {handoff ? (
        <div
          role="status"
          className="rounded-surface border border-primary/35 bg-primary/8 p-3 text-left"
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {waiting ? <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" /> : null}
            {waiting ? "Giriş bekleniyor" : "Girişi tarayıcıda tamamla"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {waiting
              ? "Tarayıcıda Google ile giriş yap. Bitince uygulama kendiliğinden bağlanır; kod yazmana gerek yok."
              : "Tarayıcı açıldı. Google hesabınla giriş yap; uygulama bağlantıyı kendisi alır. Açılmazsa kodu buradan girebilirsin."}
          </p>
          {/* Kod yolu her zaman görünür: uygulamaya dönüldüğünde de elle kod girilebilir. */}
          <Link
            href="/auth/kod"
            className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Kodu gir
          </Link>
        </div>
      ) : (
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Tarayıcıda giriş yaptın ama uygulama açılmadı mı?{" "}
          <Link href="/auth/kod" className="font-semibold text-foreground underline underline-offset-2">
            Kodu gir
          </Link>
        </p>
      )}
    </div>
  );
}
