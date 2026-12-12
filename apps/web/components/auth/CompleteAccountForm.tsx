"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BIRTH_STEP_ERROR_MESSAGES, USERNAME_ERROR_MESSAGES, validateBirthStep, validateUsername } from "@serialanime/shared";
import { AuthCard } from "@/components/auth/AuthCard";
import { ActionButton, TextField } from "@/components/auth/fields";
import { Badge, ButtonLink } from "@/components/ui/kit";
import { authClient } from "@/lib/auth/auth-client";
import { useUsernameAvailability } from "@/lib/auth/auth-hooks";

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
  const availability = useUsernameAvailability(username);

  const usernameHint =
    availability === "checking"
      ? "Uygunluk kontrol ediliyor…"
      : availability === "available"
        ? "Bu kullanıcı adı müsait."
        : availability === "taken"
          ? "Bu kullanıcı adı alınmış. Başka bir tane dene."
          : "Harf, rakam ve alt çizgi.";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const next: typeof errors = {};
    const usernameResult = validateUsername(username);
    if (!usernameResult.ok) next.username = USERNAME_ERROR_MESSAGES[usernameResult.error];
    else if (availability === "taken") next.username = "Bu kullanıcı adı alınmış. Başka bir tane dene.";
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
      router.push("/");
      router.refresh(); // oturum durumunu tazele (onboarding tamamlandı)
    } catch {
      setErrors({ form: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." });
    } finally {
      setSubmitting(false);
    }
  }

  if (blocked) {
    return (
      <AuthCard title="Üzgünüz" subtitle="SerialAnime'yi kullanmak için en az 13 yaşında olmalısın. Hesabın silindi.">
        <ButtonLink href="/" variant="secondary" icon={ArrowLeft}>
          Ana sayfaya dön
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Hesabını tamamla" subtitle={`${email} ile giriş yaptın. Devam etmeden önce iki şeye ihtiyacımız var.`}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Adım 2/2
          </span>
          <span className="h-px flex-1 bg-line" aria-hidden="true" />
          <Badge tone="accent">
            <ShieldCheck className="size-3" aria-hidden="true" />
            Son adım
          </Badge>
        </div>

        <TextField label="Kullanıcı adı" name="username" autoComplete="username" value={username} onChange={setUsername} error={errors.username} hint={usernameHint} maxLength={20} autoFocus />
        <TextField label="Doğum tarihin" name="birthDate" type="date" value={birthDate} onChange={setBirthDate} error={errors.birthDate} hint="Yaş sınırı ve içerik uygunluğu için kullanılır; sonradan değiştirilemez." />

        <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-control bg-muted/50 p-3 text-sm transition-colors hover:bg-muted/70">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
          />
          <span className="text-muted-foreground">
            <Link href="/sartlar" target="_blank" className="font-semibold text-primary hover:underline">
              Kullanım Şartları
            </Link>
            ,{" "}
            <Link href="/gizlilik" target="_blank" className="font-semibold text-primary hover:underline">
              Gizlilik Politikası
            </Link>{" "}
            ve{" "}
            <Link href="/topluluk-kurallari" target="_blank" className="font-semibold text-primary hover:underline">
              Topluluk Kuralları
            </Link>
            &apos;nı okudum, kabul ediyorum.
          </span>
        </label>

        {errors.form ? (
          <p role="alert" className="rounded-control bg-destructive/10 px-3 py-2 text-sm text-destructive">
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
