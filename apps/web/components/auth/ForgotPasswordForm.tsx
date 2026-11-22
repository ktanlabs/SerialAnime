"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { EMAIL_ERROR_MESSAGES, validateEmail } from "@serialanime/shared";
import { ActionButton, TextField } from "@/components/auth/fields";
import { AuthCard } from "@/components/auth/AuthCard";
import { authClient } from "@/lib/auth/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const parsed = validateEmail(email);
    if (!parsed.ok) {
      setError(EMAIL_ERROR_MESSAGES[parsed.error]);
      return;
    }

    setSubmitting(true);
    setError(undefined);
    try {
      await authClient.requestPasswordReset({ email: parsed.value, redirectTo: "/sifre-sifirla" });
    } catch {
      // Hesap var/yok bilgisini sızdırmamak için hata durumunda da aynı cevabı gösteriyoruz.
    } finally {
      setSubmitting(false);
      setDone(true);
    }
  }

  return (
    <AuthCard
      title="Şifreni sıfırla"
      subtitle="E-posta adresini gir, sıfırlama bağlantısını gönderelim."
      footer={
        <Link href="/giris" className="font-semibold text-primary">
          Girişe dön
        </Link>
      }
    >
      {done ? (
        <p role="status" className="rounded-lg bg-muted/60 px-4 py-3 text-sm">
          Bu e-posta adresiyle kayıtlı bir hesap varsa sıfırlama bağlantısını gönderdik. Gelen kutunu ve spam
          klasörünü kontrol et.
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
          <TextField
            label="E-posta"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            enterKeyHint="send"
            value={email}
            onChange={setEmail}
            error={error}
            autoFocus
          />
          <div className="mt-2">
            <ActionButton disabled={submitting}>{submitting ? "Gönderiliyor…" : "Bağlantı gönder"}</ActionButton>
          </div>
        </form>
      )}
    </AuthCard>
  );
}
