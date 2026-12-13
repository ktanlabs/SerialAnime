"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { KeyRound } from "lucide-react";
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
      // Native uygulama: OAuth'u sistem tarayıcısında aç, deep link ile geri dön.
      if (isNativeApp()) {
        const { data, error: authError } = await authClient.signIn.social({
          provider: "google",
          callbackURL: "/auth/handoff",
          errorCallbackURL: "/giris?google=hata",
          disableRedirect: true,
        });
        if (authError || !data?.url) throw new Error();
        // Deep link tamamlama NativeDeepLinkHandler tarafından yapılır (soğuk/açık başlatma fark etmeksizin).
        await openExternalUrl(data.url);
        // Tarayıcıdan dönünce oturum varsa tamamlama sayfasına git (deep link çalışmadıysa yedek).
        let completed = false;
        const checkSession = async () => {
          if (completed) return;
          try {
            const res = await fetch("/api/auth/get-session", { credentials: "include", cache: "no-store" });
            if (!res.ok) return;
            const json = (await res.json()) as { session?: unknown } | null;
            if (json && json.session) {
              completed = true;
              await closeExternalBrowser();
              router.push("/hesabi-tamamla");
              router.refresh();
            }
          } catch {
            /* no-op */
          }
        };
        const onVisibility = () => {
          if (document.visibilityState === "visible") {
            void checkSession();
            setBusy(null);
          }
        };
        document.addEventListener("visibilitychange", onVisibility);
        // Periyodik kontrol: bazı ortamlarda visibility olayı gecikebilir.
        const poll = window.setInterval(() => {
          if (document.visibilityState === "visible") void checkSession();
        }, 3000);
        window.setTimeout(() => window.clearInterval(poll), 120000);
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
      {/* Uygulama tarayıcıdan geri açılmazsa: tarayıcıdaki kodu burada kullan. */}
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Tarayıcıda giriş yaptın ama uygulama açılmadı mı?{" "}
        <Link href="/auth/kod" className="font-semibold text-foreground underline underline-offset-2">
          Kodu gir
        </Link>
      </p>
    </div>
  );
}
