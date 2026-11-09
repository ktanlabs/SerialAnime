"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BIRTH_STEP_ERROR_MESSAGES, USERNAME_ERROR_MESSAGES, validateBirthStep, validateUsername } from "@serialanime/shared";
import { AuthCard } from "@/components/auth/AuthCard";
import { ActionButton, TextField } from "@/components/auth/fields";
import { authClient } from "@/lib/auth/auth-client";

const SERVER_ERRORS: Record<string, string> = {
  invalid_birth_date: "Doğum tarihini kontrol et.",
  invalid_username: "Kullanıcı adı geçersiz.",
  username_taken: "Bu kullanıcı adı alınmış. Başka bir tane dene.",
  invalid_body: "Tüm alanları doldur ve şartları kabul et.",
  unauthorized: "Oturumun sona ermiş. Yeniden giriş yap.",
};

export function CompleteAccountForm({ email }: { email: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<{ username?: string; birthDate?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const next: typeof errors = {};
    const usernameResult = validateUsername(username);
    if (!usernameResult.ok) next.username = USERNAME_ERROR_MESSAGES[usernameResult.error];
    const birth = validateBirthStep(birthDate);
    if (!birth.ok) next.birthDate = BIRTH_STEP_ERROR_MESSAGES[birth.error];
    if (!accepted) next.form = "Devam etmek için şartları kabul etmelisin.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/account/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, birthDate, acceptTerms: true }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.status === 403 && data.error === "under_age") {
        await authClient.signOut().catch(() => undefined);
        setBlocked(true);
        return;
      }
      if (!response.ok) {
        setErrors({ form: (data.error && SERVER_ERRORS[data.error]) || "Kaydedilemedi. Tekrar dene." });
        return;
      }
      window.location.assign("/"); // oturum durumunu tazelemek için tam yükleme
    } catch {
      setErrors({ form: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." });
    } finally {
      setSubmitting(false);
    }
  }

  if (blocked) {
    return (
      <AuthCard title="Üzgünüz" subtitle="SerialAnime'yi kullanmak için en az 13 yaşında olmalısın. Hesabın silindi.">
        <Link href="/" className="font-semibold text-accent">
          Ana sayfaya dön
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Hesabını tamamla" subtitle={`${email} ile giriş yaptın. Devam etmeden önce iki şeye ihtiyacımız var.`}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <TextField label="Kullanıcı adı" name="username" autoComplete="username" value={username} onChange={setUsername} error={errors.username} hint="Harf, rakam ve alt çizgi." />
        <TextField label="Doğum tarihin" name="birthDate" type="date" value={birthDate} onChange={setBirthDate} error={errors.birthDate} hint="Yaş sınırı ve içerik uygunluğu için kullanılır; sonradan değiştirilemez." />

        <label className="mt-2 flex items-start gap-3 text-sm">
          <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className="mt-1 size-5 accent-[var(--accent)]" />
          <span>
            <Link href="/sartlar" target="_blank" className="underline">
              Kullanım Şartları
            </Link>
            ,{" "}
            <Link href="/gizlilik" target="_blank" className="underline">
              Gizlilik Politikası
            </Link>{" "}
            ve{" "}
            <Link href="/topluluk-kurallari" target="_blank" className="underline">
              Topluluk Kuralları
            </Link>
            &apos;nı okudum, kabul ediyorum.
          </span>
        </label>

        {errors.form ? (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        ) : null}
        <div className="mt-2">
          <ActionButton disabled={submitting}>{submitting ? "Kaydediliyor…" : "Hesabımı tamamla"}</ActionButton>
        </div>
      </form>
    </AuthCard>
  );
}
