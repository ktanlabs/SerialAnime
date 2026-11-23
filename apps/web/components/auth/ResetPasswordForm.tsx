"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PASSWORD_ISSUE_MESSAGES, checkPasswordPolicy, estimatePasswordStrength } from "@serialanime/shared";
import { ActionButton, PasswordField, PasswordStrength } from "@/components/auth/fields";
import { AuthCard } from "@/components/auth/AuthCard";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError } from "@/lib/auth/auth-errors";
import { usePwnedStatus } from "@/lib/auth/auth-hooks";

interface ResetPasswordFormProps {
  token: string | null;
  linkInvalid: boolean;
}

export function ResetPasswordForm({ token, linkInvalid }: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const policyOk = checkPasswordPolicy(password).ok;
  const pwned = usePwnedStatus(password, policyOk);
  const strength = estimatePasswordStrength(password);

  if (!token || linkInvalid) {
    return (
      <AuthCard title="Bağlantı geçersiz" subtitle="Bu şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş.">
        <Link
          href="/sifremi-unuttum"
          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
        >
          Yeni bağlantı iste
        </Link>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard title="Şifren güncellendi" subtitle="Yeni şifrenle giriş yapabilirsin.">
        <Link
          href="/giris"
          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
        >
          Giriş yap
        </Link>
      </AuthCard>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !token) return;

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
      const { error: resetError } = await authClient.resetPassword({ newPassword: password, token });
      if (resetError) {
        setError(describeAuthError(resetError));
        return;
      }
      setDone(true);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title="Yeni şifre belirle" subtitle="Uzun bir cümle, kısa ve karmaşık bir şifreden daha güvenlidir.">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <PasswordField
          label="Yeni şifre"
          name="new-password"
          autoComplete="new-password"
          enterKeyHint="go"
          value={password}
          onChange={setPassword}
          error={error}
          hint="En az 10 karakter."
          autoFocus
        />
        <PasswordStrength score={strength} pwned={pwned} visible={password.length > 0} />
        <PasswordField
          label="Yeni şifre (tekrar)"
          name="confirm-password"
          autoComplete="new-password"
          enterKeyHint="go"
          value={confirm}
          onChange={setConfirm}
          hint="Yazım hatasını yakalamak için aynı şifreyi ikinci kez gir."
        />
        <div className="mt-2">
          <ActionButton disabled={submitting}>{submitting ? "Kaydediliyor…" : "Şifreyi güncelle"}</ActionButton>
        </div>
      </form>
    </AuthCard>
  );
}
