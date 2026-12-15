"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  EMAIL_ERROR_MESSAGES,
  PASSWORD_ISSUE_MESSAGES,
  checkPasswordPolicy,
  estimatePasswordStrength,
  validateEmail,
} from "@serialanime/shared";
import { ActionButton, PasswordField, PasswordStrength, TextField } from "@/components/auth/fields";
import { AuthCard } from "@/components/auth/AuthCard";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError } from "@/lib/auth/auth-errors";
import { usePwnedStatus } from "@/lib/auth/auth-hooks";

type Mode = "link" | "code";
type Step = "request" | "sent" | "reset" | "done";

/**
 * Şifre sıfırlama.
 *
 * İki yol sunulur:
 *  - **Kod ile:** e-posta adresine 6 haneli kod gider; kod + yeni şifre aynı ekranda girilir.
 *    Mobil uygulamada ya da bağlantı başka tarayıcıda açıldığında en pratik yoldur.
 *  - **Bağlantı ile:** klasik sıfırlama bağlantısı.
 */
export function ForgotPasswordForm() {
  const [mode, setMode] = useState<Mode>("code");
  const [step, setStep] = useState<Step>("request");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const policyOk = checkPasswordPolicy(password).ok;
  const pwned = usePwnedStatus(password, policyOk);
  const strength = estimatePasswordStrength(password);

  function switchMode(next: Mode) {
    setMode(next);
    setStep("request");
    setError(undefined);
    setEmailError(undefined);
    setOtp("");
  }

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const parsed = validateEmail(email);
    if (!parsed.ok) {
      setEmailError(EMAIL_ERROR_MESSAGES[parsed.error]);
      return;
    }
    setSubmitting(true);
    setEmailError(undefined);
    setError(undefined);
    try {
      // Hesap var/yok bilgisi sızdırılmaz: her durumda aynı ekran gösterilir.
      await authClient.emailOtp.requestPasswordReset({ email: parsed.value });
      setEmail(parsed.value);
      setStep("reset");
    } catch {
      setStep("reset");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const code = otp.replace(/\D/g, "").slice(0, 6);
    if (code.length !== 6) {
      setError("6 haneli kodu gir.");
      return;
    }
    const policy = checkPasswordPolicy(password);
    if (!policy.ok) {
      setError(PASSWORD_ISSUE_MESSAGES[policy.error]);
      return;
    }
    if (pwned === "pwned") {
      setError("Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.");
      return;
    }
    if (confirm !== password) {
      setError("Şifreler eşleşmiyor. İki alanı da aynı yaz.");
      return;
    }
    setSubmitting(true);
    setError(undefined);
    try {
      const { error: resetError } = await authClient.emailOtp.resetPassword({
        email,
        otp: code,
        password,
      });
      if (resetError) {
        const message = describeAuthError(resetError);
        setError(
          resetError.code === "INVALID_OTP" || resetError.code === "OTP_EXPIRED"
            ? "Kod geçersiz ya da süresi dolmuş. Yeni kod isteyebilirsin."
            : message,
        );
        return;
      }
      setStep("done");
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const parsed = validateEmail(email);
    if (!parsed.ok) {
      setEmailError(EMAIL_ERROR_MESSAGES[parsed.error]);
      return;
    }
    setSubmitting(true);
    setEmailError(undefined);
    try {
      await authClient.requestPasswordReset({ email: parsed.value, redirectTo: "/sifre-sifirla" });
    } catch {
      // Hesap var/yok bilgisini sızdırmamak için hata durumunda da aynı cevap verilir.
    } finally {
      setSubmitting(false);
      setStep("sent");
    }
  }

  const tabs = (
    <div className="mb-4 flex rounded-full bg-muted p-1 text-[0.8125rem] font-semibold" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={mode === "code"}
        onClick={() => switchMode("code")}
        className={`flex-1 rounded-full py-2 transition-colors ${mode === "code" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
      >
        Kod ile sıfırla
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "link"}
        onClick={() => switchMode("link")}
        className={`flex-1 rounded-full py-2 transition-colors ${mode === "link" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
      >
        Bağlantı ile
      </button>
    </div>
  );

  if (mode === "code" && step === "done") {
    return (
      <AuthCard title="Şifren güncellendi" subtitle="Yeni şifrenle giriş yapabilirsin.">
        <Link
          href="/giris"
          className="inline-flex h-12 w-full items-center justify-center rounded-control bg-primary text-sm font-semibold text-primary-foreground"
        >
          Giriş yap
        </Link>
      </AuthCard>
    );
  }

  if (mode === "code" && step === "reset") {
    return (
      <AuthCard
        title="Kodu gir"
        subtitle={`${email} adresine 6 haneli bir kod gönderdik. Kod 5 dakika geçerlidir.`}
        footer={
          <button type="button" onClick={() => switchMode("code")} className="font-semibold text-primary">
            Farklı bir e-posta dene
          </button>
        }
      >
        <form onSubmit={submitCode} noValidate className="flex flex-col gap-2">
          <label htmlFor="reset-otp" className="text-[0.8125rem] font-semibold">
            Doğrulama kodu
          </label>
          <input
            id="reset-otp"
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="000000"
            className="field h-14 w-full text-center font-mono text-2xl font-bold tracking-[0.45em]"
          />
          <PasswordField
            label="Yeni şifre"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
          />
          <PasswordStrength score={strength} pwned={pwned} visible={password.length > 0} />
          <PasswordField
            label="Yeni şifre (tekrar)"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            error={error}
          />
          <div className="mt-1">
            <ActionButton disabled={submitting}>{submitting ? "Güncelleniyor…" : "Şifreyi güncelle"}</ActionButton>
          </div>
          <p className="mt-1 text-center text-xs text-muted-foreground">
            Kod gelmedi mi? Spam klasörüne bak ya da{" "}
            <button
              type="button"
              onClick={() => void authClient.emailOtp.requestPasswordReset({ email }).catch(() => undefined)}
              className="font-semibold text-primary"
            >
              yeni kod iste
            </button>
            .
          </p>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Şifreni sıfırla"
      subtitle={
        mode === "code"
          ? "E-posta adresini gir; 6 haneli kodu gönderelim. Kodla yeni şifreni hemen belirleyebilirsin."
          : "E-posta adresini gir; sıfırlama bağlantısını gönderelim."
      }
      footer={
        <Link href="/giris" className="font-semibold text-primary">
          Girişe dön
        </Link>
      }
    >
      {tabs}

      {mode === "link" && step === "sent" ? (
        <div role="status" className="flex flex-col gap-3">
          <p className="rounded-control bg-muted/60 px-4 py-3 text-sm leading-relaxed">
            <strong className="font-semibold">{email}</strong> adresiyle kayıtlı bir hesap varsa sıfırlama
            bağlantısı gönderdik. Gelen kutunu ve spam klasörünü kontrol et.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Bağlantı bir süre sonra geçersiz olur; gelmezse yeni bir bağlantı isteyebilirsin.
          </p>
          <button
            type="button"
            onClick={() => {
              setStep("request");
              setEmail("");
            }}
            className="inline-flex h-11 items-center justify-center rounded-control bg-muted px-5 text-sm font-semibold text-foreground hover:bg-secondary"
          >
            Farklı bir e-posta dene
          </button>
        </div>
      ) : (
        <form onSubmit={mode === "code" ? requestCode : requestLink} noValidate className="flex flex-col gap-2">
          <TextField
            label="E-posta"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            enterKeyHint="send"
            value={email}
            onChange={setEmail}
            error={emailError}
            autoFocus
          />
          <div className="mt-2">
            <ActionButton disabled={submitting}>
              {submitting ? "Gönderiliyor…" : mode === "code" ? "Kod gönder" : "Bağlantı gönder"}
            </ActionButton>
          </div>
        </form>
      )}
    </AuthCard>
  );
}
