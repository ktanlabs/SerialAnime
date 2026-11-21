"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { GENRE_OPTIONS, MAX_PREFERRED_GENRES, genreLabel } from "@/lib/profile/genres";
import { cn } from "@/lib/core/cn";

const STEPS = ["Hoş geldin", "Türler", "Özet"] as const;

/**
 * Kayıt sonrası kısa onboarding (talimat §11).
 *
 * Üç adım: karşılama → tür seçimi → özet. Seçimler sunucuya yazılır (`/api/onboarding/turler`);
 * yalnızca frontend state'inde tutulmaz. "Şimdilik atla" da kaydeder, böylece kullanıcı her
 * girişte tekrar sorulmaz — ama öneriler yine trend listesinden beslenir.
 */
export function GenreOnboarding({
  name,
  initialGenres = [],
  editing = false,
}: {
  name: string;
  initialGenres?: string[];
  editing?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>(initialGenres);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(value: string) {
    setSelected((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : current.length >= MAX_PREFERRED_GENRES
          ? current
          : [...current, value],
    );
  }

  async function save(genres: string[]) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/turler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ genres }),
      });
      if (!response.ok) {
        setError("Kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
        return;
      }
      router.push(editing ? "/profil" : "/");
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="onboarding-title">
      <header className="flex flex-col gap-2">
        <p className="eyebrow">Kurulum · {step + 1}/{STEPS.length}</p>
        <h1 id="onboarding-title" className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {step === 0
            ? editing
              ? "Öneri tercihlerin"
              : `Hoş geldin, ${name}`
            : step === 1
              ? "Hangi türleri seviyorsun?"
              : "Hazırsın"}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {step === 0
            ? "Birkaç soruyla ana sayfanı sana göre düzenleyelim. İstediğin zaman ayarlardan değiştirebilirsin."
            : step === 1
              ? `En fazla ${MAX_PREFERRED_GENRES} tür seç. Seçtiğin türler “Senin için” bölümünü belirler.`
              : "Seçimlerin kaydedildi. Ana sayfandaki öneriler artık bu türlere göre sıralanacak."}
        </p>
      </header>

      <ol className="flex items-center gap-1.5" aria-label="Kurulum adımları">
        {STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              index <= step ? "bg-primary" : "bg-line",
            )}
          >
            <span className="sr-only">{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Zevkine uygun animeleri öne çıkarır, izlediklerini tekrar önermeyiz.
          </p>
        </div>
      ) : null}

      {step === 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Sevdiğin türler</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {GENRE_OPTIONS.map((option) => {
              const checked = selected.includes(option.value);
              return (
                <label
                  key={option.value}
                  className={cn(
                    "flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                    checked
                      ? "border-primary bg-accent-soft/60"
                      : "border-border bg-card hover:border-input",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(option.value)}
                    className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="block text-xs leading-relaxed text-muted-foreground">{option.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
            {selected.length}/{MAX_PREFERRED_GENRES} seçildi
          </p>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <div className="rounded-xl border border-border bg-card p-4">
          {selected.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Tür seçmedin. Öneriler şimdilik haftanın trendlerinden gelecek.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {selected.map((genre) => (
                <li
                  key={genre}
                  className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-primary"
                >
                  <Check className="size-3" aria-hidden="true" />
                  {genreLabel(genre)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl bg-muted p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (step === 0 ? void save([]) : setStep((current) => current - 1))}
          disabled={saving}
          className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {step === 0 ? "Şimdilik atla" : (
            <>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Geri
            </>
          )}
        </button>

        {step < 2 ? (
          <button
            type="button"
            onClick={() => (step === 1 && selected.length === 0 ? void save([]) : setStep((current) => current + 1))}
            disabled={saving}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : step === 1 && selected.length === 0 ? "Atla" : "Devam"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void save(selected)}
            disabled={saving}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : "Tamamla"}
            <Check className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
