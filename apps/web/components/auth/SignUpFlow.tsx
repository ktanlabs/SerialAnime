"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  BIRTH_STEP_ERROR_MESSAGES,
  EMAIL_ERROR_MESSAGES,
  PASSWORD_ISSUE_MESSAGES,
  USERNAME_ERROR_MESSAGES,
  checkPasswordPolicy,
  estimatePasswordStrength,
  validateBirthStep,
  validateEmail,
  validateUsername,
} from "@serialanime/shared";
import { ActionButton, PasswordField, PasswordStrength, TextField } from "@/components/auth/fields";
import { AuthCard } from "@/components/auth/AuthCard";
import { SocialAuth } from "@/components/auth/SocialAuth";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError } from "@/lib/auth/auth-errors";
import { usePwnedStatus, useUsernameAvailability } from "@/lib/auth/auth-hooks";
import { cn } from "@/lib/core/cn";

const STEPS = ["Hesap", "Kullanıcı adı", "Doğum tarihi"] as const;

type FieldErrors = Partial<Record<"email" | "password" | "username" | "birthDate" | "form", string>>;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const INVITE_CODE_STORAGE_KEY = "serialanime_invite_code";

export function SignUpFlow({
  googleEnabled = false,
  artwork,
}: {
  googleEnabled?: boolean;
  /** Marka panelindeki poster duvarı için anime kapakları. */
  artwork?: readonly (string | null)[];
}) {
  const searchParams = useSearchParams();
  const inviteRef = searchParams.get("ref");
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  // Bir davet bağlantısıyla geldiyse kodu sakla; e-posta doğrulanıp giriş yapılınca kullanılacak
  // (bkz. LoginForm — Better Auth doğrulama sonrası oturumu kendisi açıyor, biz yalnızca kodu taşıyoruz).
  useEffect(() => {
    if (inviteRef) {
      try {
        window.sessionStorage.setItem(INVITE_CODE_STORAGE_KEY, inviteRef);
      } catch {
        // Depolama kapalı olabilir; davet ödülü bu durumda verilmez, kayıt yine de çalışır.
      }
    }
  }, [inviteRef]);

  const identity = { username, email };
  const passwordOk = checkPasswordPolicy(password, identity).ok;
  const pwned = usePwnedStatus(password, passwordOk);
  const strength = estimatePasswordStrength(password, identity);
  const availability = useUsernameAvailability(username);

  const birthCheck = birthDate ? validateBirthStep(birthDate) : null;
  const underAge = birthCheck !== null && !birthCheck.ok && birthCheck.error === "under_min_age";

  if (sentTo) return <VerifyNotice email={sentTo} />;

  function goBack() {
    setErrors({});
    setStep((current) => Math.max(0, current - 1));
  }

  /** Özet satırındaki "Değiştir" bağlantıları: hatayı temizleyip ilgili adıma döner. */
  function jumpTo(target: number) {
    setErrors({});
    setStep(target);
  }

  function validateAccountStep(): boolean {
    const next: FieldErrors = {};
    const emailResult = validateEmail(email);
    if (!emailResult.ok) next.email = EMAIL_ERROR_MESSAGES[emailResult.error];

    const passwordResult = checkPasswordPolicy(password, { email });
    if (!passwordResult.ok) next.password = PASSWORD_ISSUE_MESSAGES[passwordResult.error];
    else if (pwned === "pwned") next.password = "Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateUsernameStep(): boolean {
    const next: FieldErrors = {};
    const usernameResult = validateUsername(username);
    if (!usernameResult.ok) next.username = USERNAME_ERROR_MESSAGES[usernameResult.error];
    else if (availability === "taken") next.username = "Bu kullanıcı adı alınmış. Başka bir tane dene.";
    else {
      // Şifre, kullanıcı adını içeriyor mu? (İlk adımda kullanıcı adı henüz bilinmiyordu.)
      const passwordResult = checkPasswordPolicy(password, { email, username: usernameResult.value });
      if (!passwordResult.ok) {
        next.username = "Şifren kullanıcı adını içeriyor. Geri dönüp şifreni ya da kullanıcı adını değiştir.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submitAccount(): Promise<void> {
    const birth = validateBirthStep(birthDate);
    if (!birth.ok) {
      setErrors({ birthDate: BIRTH_STEP_ERROR_MESSAGES[birth.error] });
      return;
    }
    const emailResult = validateEmail(email);
    const usernameResult = validateUsername(username);
    if (!emailResult.ok || !usernameResult.ok) return;

    setSubmitting(true);
    setErrors({});
    try {
      const { error } = await authClient.signUp.email({
        email: emailResult.value,
        password,
        name: usernameResult.value,
        username: usernameResult.value,
        birthDate: birth.value.birthDate,
        callbackURL: "/giris?dogrulandi=1",
      });
      if (error) {
        setErrors({ form: describeAuthError(error) });
        return;
      }
      setSentTo(emailResult.value);
    } catch {
      setErrors({ form: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (step === 0) {
      if (validateAccountStep()) setStep(1);
    } else if (step === 1) {
      if (validateUsernameStep()) setStep(2);
    } else {
      await submitAccount();
    }
  }

  const usernameHint =
    availability === "checking"
      ? "Uygunluk kontrol ediliyor…"
      : availability === "available"
        ? "Bu kullanıcı adı müsait."
        : "3–20 karakter; küçük harf, rakam ve alt çizgi.";

  return (
    <AuthCard
      artwork={artwork}
      title="Hesap oluştur"
      subtitle="Animeni takip et, toplulukla tartış, arkadaşlarınla izle."
      footer={
        <>
          Zaten hesabın var mı?{" "}
          <Link href="/giris" className="font-semibold text-primary">
            Giriş yap
          </Link>
        </>
      }
    >
      {inviteRef ? (
        <p className="mb-4 rounded-lg bg-accent-soft px-3 py-2.5 text-sm leading-relaxed">
          <strong className="font-semibold">Davet bağlantısıyla geldin.</strong> E-postanı
          doğruladığında davet otomatik olarak işlenir.
        </p>
      ) : null}

      <ol className="mb-6 flex gap-2" aria-label="Kayıt adımları">
        {STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className="flex flex-1 flex-col gap-1.5"
          >
            <span className={cn("h-1.5 rounded-full", index <= step ? "bg-primary" : "bg-border")} />
            <span className={cn("text-xs font-medium", index === step ? "text-foreground" : "text-muted-foreground")}>
              {index + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
          {step === 0 ? "E-posta ve şifre" : step === 1 ? "Kullanıcı adını seç" : "Doğum tarihin"}
        </h2>

        {step === 0 ? (
          <>
            <TextField
              label="E-posta"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              enterKeyHint="next"
              value={email}
              onChange={setEmail}
              error={errors.email}
              autoFocus
            />
            <PasswordField
              label="Şifre"
              name="new-password"
              autoComplete="new-password"
              enterKeyHint="next"
              value={password}
              onChange={setPassword}
              error={errors.password}
              hint="En az 10 karakter. Uzun bir cümle en iyi şifredir."
            />
            <PasswordStrength score={strength} pwned={pwned} visible={password.length > 0} />
          </>
        ) : null}

        {step === 1 ? (
          <TextField
            label="Kullanıcı adı"
            name="username"
            autoComplete="username"
            enterKeyHint="next"
            value={username}
            onChange={setUsername}
            error={errors.username}
            hint={usernameHint}
            maxLength={20}
            autoFocus
          />
        ) : null}

        {step === 2 ? (
          <>
            <div className="mb-1 flex flex-col divide-y divide-border/60 rounded-lg bg-muted/40 px-3">
              <div className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">E-posta</span>
                  <span className="block truncate font-medium">{email}</span>
                </span>
                <button
                  type="button"
                  onClick={() => jumpTo(0)}
                  className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-primary"
                >
                  Değiştir
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Kullanıcı adı</span>
                  <span className="block truncate font-medium">@{username}</span>
                </span>
                <button
                  type="button"
                  onClick={() => jumpTo(1)}
                  className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-primary"
                >
                  Değiştir
                </button>
              </div>
            </div>
            <TextField
              label="Doğum tarihi"
              type="date"
              name="birthdate"
              autoComplete="bday"
              value={birthDate}
              onChange={setBirthDate}
              min="1900-01-01"
              max={todayIso()}
              error={errors.birthDate ?? (underAge ? BIRTH_STEP_ERROR_MESSAGES.under_min_age : undefined)}
              hint="Doğum tarihin herkese açık değildir ve sonradan değiştirilemez."
              autoFocus
            />
            {birthCheck?.ok && birthCheck.value.ageBracket === "teen" ? (
              <p className="rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
                18 yaşından küçük hesaplarda 18+ içerikler her zaman kapalıdır.
              </p>
            ) : null}
          </>
        ) : null}

        {errors.form ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            {errors.form}
          </p>
        ) : null}

        <div className="mt-2 flex flex-col gap-2">
          <ActionButton disabled={submitting || (step === 2 && (birthCheck === null || !birthCheck.ok))}>
            {step < 2 ? "Devam" : submitting ? "Hesap oluşturuluyor…" : "Hesap oluştur"}
          </ActionButton>
          {step > 0 ? (
            <ActionButton type="button" variant="secondary" onClick={goBack} disabled={submitting}>
              Geri
            </ActionButton>
          ) : null}
        </div>

        {step === 2 ? (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Hesap oluşturarak{" "}
            <Link href="/sartlar" className="underline">
              Kullanım Şartları
            </Link>{" "}
            ve{" "}
            <Link href="/gizlilik" className="underline">
              Gizlilik Politikası
            </Link>
            &apos;nı kabul etmiş olursun.
          </p>
        ) : null}
      </form>
      {step === 0 ? <SocialAuth googleEnabled={googleEnabled} mode="signup" /> : null}
    </AuthCard>
  );
}

function VerifyNotice({ email }: { email: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function resend() {
    setStatus("sending");
    try {
      const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/giris?dogrulandi=1" });
      setStatus(error ? "error" : "sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <AuthCard title="E-postanı doğrula" subtitle={`${email} adresine bir doğrulama bağlantısı gönderdik.`}>
      <p className="text-sm text-muted-foreground">
        Bağlantıya tıkladığında hesabın etkinleşir. Gelen kutunda göremezsen spam klasörüne de bak.
      </p>
      <div className="mt-6 flex flex-col gap-2" aria-live="polite">
        <ActionButton type="button" variant="secondary" onClick={resend} disabled={status === "sending"}>
          {status === "sending" ? "Gönderiliyor…" : "Bağlantıyı tekrar gönder"}
        </ActionButton>
        {status === "sent" ? <p className="text-center text-sm text-success">Bağlantıyı tekrar gönderdik.</p> : null}
        {status === "error" ? (
          <p className="text-center text-sm text-destructive">Gönderilemedi. Biraz bekleyip tekrar dene.</p>
        ) : null}
        <Link href="/giris" className="mt-2 text-center text-sm font-semibold text-primary">
          Giriş sayfasına git
        </Link>
      </div>
    </AuthCard>
  );
}
