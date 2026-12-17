"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ActionButton, PasswordField, TextField } from "@/components/auth/fields";
import { AuthCard } from "@/components/auth/AuthCard";
import { SocialAuth } from "@/components/auth/SocialAuth";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError, isEmailNotVerified } from "@/lib/auth/auth-errors";

const INVITE_CODE_STORAGE_KEY = "serialanime_invite_code";

interface LoginFormProps {
  justVerified: boolean;
  /** Google yönlendirmesinden hata ile dönüldü (`?google=hata`). */
  googleError?: boolean;
  googleEnabled?: boolean;
  /** Silme talebi oluşturulduktan sonra giriş ekranına dönüldü (`?silme=1`). */
  deletionNotice?: boolean;
}

export function LoginForm({
  justVerified,
  googleError = false,
  googleEnabled = false,
  deletionNotice = false,
}: LoginFormProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const isEmail = identifier.includes("@");

  // E-posta doğrulaması az önce tamamlandıysa (`autoSignInAfterVerification` sayesinde oturum artık
  // açık olmalı) ve kayıt sırasında bir davet kodu saklandıysa, tam burada bir kez kullanılır.
  useEffect(() => {
    if (!justVerified || !session) return;

    let code: string | null = null;
    try {
      code = window.sessionStorage.getItem(INVITE_CODE_STORAGE_KEY);
      window.sessionStorage.removeItem(INVITE_CODE_STORAGE_KEY);
    } catch {
      return;
    }
    if (!code) return;

    void fetch("/api/invites/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }); // Sonucu görmezden geliriz: kod geçersiz/kullanılmışsa sessizce yok sayılır, akışı bozmaz.
  }, [justVerified, session]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const value = identifier.trim();
    if (!value || !password) {
      setError("E-posta veya kullanıcı adını ve şifreni gir.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsVerification(false);
    setResendState("idle");

    try {
      const result = value.includes("@")
        ? await authClient.signIn.email({
            email: value.toLowerCase(),
            password,
            rememberMe: remember,
          })
        : await authClient.signIn.username({
            username: value.toLowerCase(),
            password,
            rememberMe: remember,
          });

      if (result.error) {
        setError(describeAuthError(result.error));
        setNeedsVerification(isEmailNotVerified(result.error));
        return;
      }

      router.push("/profil");
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resendVerification() {
    if (resendState === "sending") return;
    setResendState("sending");
    try {
      const { error: resendError } = await authClient.sendVerificationEmail({
        email: identifier.trim().toLowerCase(),
        callbackURL: "/giris?dogrulandi=1",
      });
      setResendState(resendError ? "error" : "sent");
    } catch {
      setResendState("error");
    }
  }

  return (
    <AuthCard
      title="Giriş yap"
      subtitle="Kaldığın yerden devam et."
      footer={
        <>
          Hesabın yok mu?{" "}
          <Link href="/kayit" className="font-semibold text-primary">
            Kayıt ol
          </Link>
        </>
      }
    >
      {googleError ? (
        <p role="alert" className="mb-4 rounded-control bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          Google ile giriş tamamlanamadı. Tekrar dene; sorun sürerse e-posta ve şifrenle giriş
          yapabilirsin.
        </p>
      ) : null}

      {justVerified ? (
        <p role="status" className="mb-4 rounded-control bg-success/10 px-3 py-2.5 text-sm text-success">
          E-posta adresin doğrulandı. Şimdi giriş yapabilirsin.
        </p>
      ) : null}

      {deletionNotice ? (
        <p role="status" className="mb-4 rounded-control bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          Hesabın silinme sürecine alındı ve oturumların kapatıldı. Tekrar giriş yaparak kalan
          süreyi görebilir veya silme talebini iptal edebilirsin.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <TextField
          label="E-posta veya kullanıcı adı"
          name="username"
          autoComplete="username"
          enterKeyHint="next"
          value={identifier}
          onChange={setIdentifier}
          hint={
            identifier.trim()
              ? isEmail
                ? "E-posta adresinle giriş yapıyorsun."
                : "Kullanıcı adınla giriş yapıyorsun."
              : undefined
          }
          autoFocus
        />
        <PasswordField
          label="Şifre"
          name="password"
          autoComplete="current-password"
          enterKeyHint="go"
          value={password}
          onChange={setPassword}
        />

        <div className="flex items-center justify-between">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-5 rounded accent-[var(--primary)]"
            />
            Beni hatırla
          </label>
          <Link
            href="/sifremi-unuttum"
            className="-my-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            Şifremi unuttum
          </Link>
        </div>

        {error ? (
          <div role="alert" className="rounded-control bg-destructive/10 px-3 py-2.5 text-sm">
            <p className="text-destructive">{error}</p>
            {needsVerification && isEmail ? (
              <div className="mt-2">
                <p className="text-muted-foreground">
                  Doğrulama bağlantısını <strong className="font-semibold text-foreground">{identifier.trim()}</strong>{" "}
                  adresine gönderebiliriz.
                </p>
                <button
                  type="button"
                  onClick={resendVerification}
                  disabled={resendState === "sending"}
                  className="min-h-11 font-semibold text-primary disabled:opacity-60"
                >
                  {resendState === "sending" ? "Gönderiliyor…" : "Doğrulama bağlantısını tekrar gönder"}
                </button>
                {resendState === "sent" ? (
                  <p className="mt-1 text-success">Bağlantıyı tekrar gönderdik.</p>
                ) : null}
                {resendState === "error" ? (
                  <p className="mt-1 text-destructive">Gönderilemedi. Biraz sonra tekrar dene.</p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-2">
          <ActionButton disabled={submitting}>
            {submitting ? "Giriş yapılıyor…" : "Giriş yap"}
          </ActionButton>
        </div>
      </form>
      <SocialAuth googleEnabled={googleEnabled} mode="login" />
    </AuthCard>
  );
}
