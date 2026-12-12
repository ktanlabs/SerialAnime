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
 *
 * Tasarım: akış tek bir "sahne" kartı içinde ilerler. Üst blok marka gradyanını, başlığı ve
 * adım göstergesini taşır; içerik ortada, eylemler altta ince bir ayraçla ayrılır. Böylece
 * mobilde de masaüstünde de sayfa zıplamadan aynı yerde kalır.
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

  const isLast = step === STEPS.length - 1;
  const title =
    step === 0
      ? editing
        ? "Öneri tercihlerin"
        : `Hoş geldin, ${name}`
      : step === 1
        ? "Hangi türleri seviyorsun?"
        : "Hazırsın";
  const subtitle =
    step === 0
      ? "Birkaç soruyla ana sayfanı sana göre düzenleyelim. İstediğin zaman ayarlardan değiştirebilirsin."
      : step === 1
        ? `En fazla ${MAX_PREFERRED_GENRES} tür seç. Seçtiğin türler “Senin için” bölümünü belirler.`
        : "Seçimlerin kaydedildi. Ana sayfandaki öneriler artık bu türlere göre sıralanacak.";

  return (
    <section
      aria-labelledby="onboarding-title"
      className="mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-surface bg-card"
    >
      {/* Üst blok: marka gradyanı, başlık ve adım göstergesi. */}
      <header className="relative isolate px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(110% 100% at 12% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.26) 0%, transparent 58%), linear-gradient(180deg, var(--bg-deep) 0%, var(--card) 92%)",
          }}
        />

        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.26em] text-muted-foreground">
            <span aria-hidden="true" className="h-3 w-0.5 shrink-0 bg-sakura" />
            Kurulum
          </p>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
            {step + 1} / {STEPS.length}
          </span>
        </div>

        <h1
          id="onboarding-title"
          className="mt-3 max-w-xl text-[1.7rem] leading-[1.06] font-semibold tracking-[-0.04em] text-balance sm:text-[2.15rem]"
        >
          {title}
        </h1>
        <p className="mt-2 max-w-xl text-[0.92rem] leading-relaxed text-muted-foreground text-pretty">
          {subtitle}
        </p>

        <ol className="mt-5 flex gap-1.5" aria-label="Kurulum adımları">
          {STEPS.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined} className="min-w-0 flex-1">
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1 rounded-full transition-colors",
                  index <= step ? "bg-primary" : "bg-border",
                )}
              />
              <span
                className={cn(
                  "mt-1.5 block truncate text-[0.68rem] font-medium",
                  index === step ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </li>
          ))}
        </ol>
      </header>

      <div className="border-t border-border/60 px-5 py-5 sm:px-8 sm:py-6">
        {step === 0 ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3 rounded-surface bg-muted/40 p-4">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-primary"
                aria-hidden="true"
              >
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Zevkine uygun animeleri öne çıkarır, izlediklerini tekrar önermeyiz.
                </p>
                <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                  {GENRE_OPTIONS.length} tür arasından en fazla {MAX_PREFERRED_GENRES} tanesini
                  seçeceksin. Yalnızca iki adım sürer.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Sevdiğin türler</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {GENRE_OPTIONS.map((option) => {
                const checked = selected.includes(option.value);
                return (
                  <label
                    key={option.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-control p-3 transition-colors",
                      "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
                      checked ? "bg-primary/10" : "bg-muted/40 hover:bg-muted/70",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(option.value)}
                      className="sr-only"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-sm font-semibold",
                          checked ? "text-primary" : "text-foreground",
                        )}
                      >
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {option.hint}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full transition-colors",
                        checked
                          ? "bg-primary text-primary-foreground"
                          : "bg-background ring-1 ring-border",
                      )}
                    >
                      {checked ? <Check className="size-3" /> : null}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
                {selected.length}/{MAX_PREFERRED_GENRES} seçildi
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setSelected(GENRE_OPTIONS.slice(0, MAX_PREFERRED_GENRES).map((option) => option.value))
                  }
                  disabled={selected.length >= MAX_PREFERRED_GENRES}
                  className="press inline-flex h-11 items-center rounded-md px-2 text-xs font-semibold text-primary hover:underline disabled:opacity-40"
                >
                  Tümünü seç
                </button>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  disabled={selected.length === 0}
                  className="press inline-flex h-11 items-center rounded-md px-2 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  Temizle
                </button>
              </div>
            </div>
          </fieldset>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-3">
            {selected.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tür seçmedin. Öneriler şimdilik haftanın trendlerinden gelecek.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {selected.map((genre) => (
                  <li
                    key={genre}
                    className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    <Check className="size-3" aria-hidden="true" />
                    {genreLabel(genre)}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs tabular-nums text-muted-foreground">
              {selected.length}/{MAX_PREFERRED_GENRES} tür seçildi
            </p>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="press inline-flex min-h-11 items-center self-start rounded-md text-sm font-semibold text-primary hover:underline"
            >
              Türleri düzenle
            </button>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 rounded-control bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      {/* Eylem çubuğu: solda sakin çıkış, sağda tek birincil eylem. */}
      <div className="flex items-center justify-between gap-2 border-t border-border/60 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={() => (step === 0 ? void save([]) : setStep((current) => current - 1))}
          disabled={saving}
          className="press inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {step === 0 ? (
            "Şimdilik atla"
          ) : (
            <>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Geri
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            isLast
              ? void save(selected)
              : step === 1 && selected.length === 0
                ? void save([])
                : setStep((current) => current + 1)
          }
          disabled={saving}
          className="press inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? "Kaydediliyor…" : isLast ? "Tamamla" : step === 1 && selected.length === 0 ? "Atla" : "Devam"}
          {isLast ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <ArrowRight className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}
