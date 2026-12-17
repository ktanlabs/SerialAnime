"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Search, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  BIRTH_STEP_ERROR_MESSAGES,
  PASSWORD_ISSUE_MESSAGES,
  USERNAME_ERROR_MESSAGES,
  checkPasswordPolicy,
  estimatePasswordStrength,
  validateBirthStep,
  validateUsername,
} from "@serialanime/shared";
import { AuthCard } from "@/components/auth/AuthCard";
import { ActionButton, PasswordField, PasswordStrength, TextField } from "@/components/auth/fields";
import { Badge, ButtonLink } from "@/components/ui/kit";
import { authClient } from "@/lib/auth/auth-client";
import { usePwnedStatus, useUsernameAvailability } from "@/lib/auth/auth-hooks";
import { AVATAR_OPTIONS } from "@/lib/profile/avatars";
import { cn } from "@/lib/core/cn";

const SERVER_ERRORS: Record<string, string> = {
  invalid_birth_date: "Doğum tarihini kontrol et.",
  invalid_username: "Kullanıcı adı geçersiz.",
  username_taken: "Bu kullanıcı adı alınmış. Başka bir tane dene.",
  invalid_body: "Tüm alanları doldur ve şartları kabul et.",
  invalid_password: "Şifre belirle.",
  invalid_avatar: "Seçilen profil fotoğrafı geçersiz.",
  invalid_favorite: "Seçilen anime bulunamadı.",
  unauthorized: "Oturumun sona ermiş. Yeniden giriş yap.",
};

interface AnimeHit {
  id: number;
  title: string;
  coverUrl: string | null;
}

export function CompleteAccountForm({ email }: { email: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [favorite, setFavorite] = useState<AnimeHit | null>(null);
  const [animeQuery, setAnimeQuery] = useState("");
  const [animeHits, setAnimeHits] = useState<AnimeHit[]>([]);
  const [searchingAnime, setSearchingAnime] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<{ username?: string; password?: string; birthDate?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const availability = useUsernameAvailability(username);
  const passwordOk = checkPasswordPolicy(password, { username, email }).ok;
  const pwned = usePwnedStatus(password, passwordOk && password.length > 0);
  const strength = estimatePasswordStrength(password, { username, email });

  const usernameHint =
    availability === "checking"
      ? "Uygunluk kontrol ediliyor…"
      : availability === "available"
        ? "Bu kullanıcı adı müsait."
        : availability === "taken"
          ? "Bu kullanıcı adı alınmış. Başka bir tane dene."
          : "Harf, rakam ve alt çizgi.";

  const animeQueryActive = animeQuery.trim().length >= 2;
  const visibleAnimeHits = animeQueryActive ? animeHits : [];

  useEffect(() => {
    const query = animeQuery.trim();
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearchingAnime(true);
      void fetch(`/api/search?type=anime&q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
        cache: "no-store",
      })
        .then((response) => (response.ok ? response.json() : { results: [] }))
        .then((data: { results?: { id: number; title: string; coverUrl: string | null }[] }) =>
          setAnimeHits((data.results ?? []).slice(0, 6)),
        )
        .catch(() => setAnimeHits([]))
        .finally(() => setSearchingAnime(false));
    }, 280);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [animeQuery]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const next: typeof errors = {};
    const usernameResult = validateUsername(username);
    if (!usernameResult.ok) next.username = USERNAME_ERROR_MESSAGES[usernameResult.error];
    else if (availability === "taken") next.username = "Bu kullanıcı adı alınmış. Başka bir tane dene.";
    const passwordResult = checkPasswordPolicy(password, { username, email });
    if (!passwordResult.ok) next.password = PASSWORD_ISSUE_MESSAGES[passwordResult.error];
    else if (pwned === "pwned") next.password = "Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.";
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
        body: JSON.stringify({
          username,
          password,
          birthDate,
          acceptTerms: true,
          ...(avatarKey ? { avatarKey } : {}),
          ...(favorite ? { favoriteAnimeId: favorite.id } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.status === 403 && data.error === "under_age") {
        await authClient.signOut().catch(() => undefined);
        setBlocked(true);
        return;
      }
      if (!response.ok) {
        const key = data.error ?? "";
        const message =
          key.startsWith("password_")
            ? PASSWORD_ISSUE_MESSAGES[key.replace("password_", "") as keyof typeof PASSWORD_ISSUE_MESSAGES]
            : SERVER_ERRORS[key];
        setErrors({ form: message || "Kaydedilemedi. Tekrar dene." });
        return;
      }
      router.push("/");
      router.refresh();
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
    <AuthCard
      title="Hesabını tamamla"
      subtitle={`${email} ile giriş yaptın. Kullanıcı adını, şifreni ve profil bilgilerini belirle.`}
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Son adım
          </span>
          <span className="h-px flex-1 bg-line" aria-hidden="true" />
          <Badge tone="accent">
            <ShieldCheck className="size-3" aria-hidden="true" />
            Hesap kurulumu
          </Badge>
        </div>

        <TextField
          label="Kullanıcı adı"
          name="username"
          autoComplete="username"
          value={username}
          onChange={setUsername}
          error={errors.username}
          hint={usernameHint}
          maxLength={20}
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
          hint="En az 4 karakter. E-posta ve şifreyle de giriş yapabilirsin."
        />
        <PasswordStrength score={strength} pwned={pwned} visible={password.length > 0} />
        <TextField
          label="Doğum tarihin"
          name="birthDate"
          type="date"
          value={birthDate}
          onChange={setBirthDate}
          error={errors.birthDate}
          hint="Yaş sınırı ve içerik uygunluğu için kullanılır; sonradan değiştirilemez."
        />

        <fieldset className="mt-2">
          <legend className="text-xs font-semibold text-muted-foreground">Profil fotoğrafı (isteğe bağlı)</legend>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
            {AVATAR_OPTIONS.slice(0, 18).map((option) => {
              const active = avatarKey === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setAvatarKey(active ? null : option.key)}
                  aria-pressed={active}
                  aria-label={option.name}
                  title={option.name}
                  className={cn(
                    "relative size-12 shrink-0 overflow-hidden rounded-full border-2 bg-secondary transition-all",
                    active ? "border-primary ring-2 ring-primary/30" : "border-transparent hover:border-border",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- küçük avatar seçimi */}
                  <img src={option.src} alt="" className="size-full object-cover" loading="lazy" />
                  {active ? (
                    <span className="absolute inset-0 grid place-items-center bg-black/35 text-white">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-2">
          <legend className="text-xs font-semibold text-muted-foreground">En sevdiğin anime (isteğe bağlı)</legend>
          {favorite ? (
            <div className="mt-2 flex items-center gap-2.5 rounded-control border border-border bg-muted/40 p-2">
              {favorite.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- küçük kapak
                <img src={favorite.coverUrl} alt="" className="h-14 w-10 shrink-0 rounded object-cover" />
              ) : null}
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{favorite.title}</span>
              <button
                type="button"
                onClick={() => setFavorite(null)}
                aria-label="Seçimi kaldır"
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative mt-2">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={animeQuery}
                  onChange={(event) => setAnimeQuery(event.target.value)}
                  placeholder="Anime ara…"
                  aria-label="En sevdiğin animeyi ara"
                  className="h-11 w-full rounded-control border border-border bg-background pl-9 pr-3 text-base outline-none focus:border-ring focus:ring-2 focus:ring-primary/25"
                />
              </div>
              {animeQueryActive && searchingAnime ? <p className="mt-1.5 text-xs text-muted-foreground">Aranıyor…</p> : null}
              {visibleAnimeHits.length > 0 ? (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {visibleAnimeHits.map((hit) => (
                    <li key={hit.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setFavorite(hit);
                          setAnimeHits([]);
                          setAnimeQuery("");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left hover:bg-muted"
                      >
                        {hit.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- küçük kapak
                          <img src={hit.coverUrl} alt="" className="h-11 w-8 shrink-0 rounded object-cover" />
                        ) : null}
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{hit.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </fieldset>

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
