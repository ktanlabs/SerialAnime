"use client";

import { useState, type FormEvent } from "react";
import { DMCA_FIELD_ERROR_MESSAGES, validateDmcaForm, type DmcaFieldError } from "@serialanime/shared";

const SERVER_ERRORS: Record<string, string> = {
  rate_limited: "Kısa sürede çok fazla talep gönderdin. Biraz sonra tekrar dene.",
};

/**
 * Telif hakkı içerik kaldırma talebi formu. Bu form bir hukuki tavsiye SUNMAZ: yalnızca talebin
 * yasal olarak gereken bilgileri içerdiğini kontrol eder; talebin geçerliliğine ekibimiz karar verir.
 */
export function DmcaForm() {
  const [values, setValues] = useState({
    complainantName: "",
    complainantEmail: "",
    copyrightedWork: "",
    infringingLocation: "",
    signature: "",
  });
  const [goodFaith, setGoodFaith] = useState(false);
  const [accuracy, setAccuracy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof values) => (value: string) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const check = validateDmcaForm({ ...values, goodFaithStatement: goodFaith, accuracyStatement: accuracy });
    if (!check.ok) {
      setError(DMCA_FIELD_ERROR_MESSAGES[check.error as DmcaFieldError]);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/dmca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.value),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(SERVER_ERRORS[data.error ?? ""] ?? DMCA_FIELD_ERROR_MESSAGES[data.error as DmcaFieldError] ?? "Gönderilemedi. Lütfen tekrar dene.");
        return;
      }
      setDone(true);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-card border border-border bg-card p-5 text-sm">
        Talebini aldık. Ekibimiz inceleyecek; gerekirse verdiğin e-posta adresinden sana ulaşacağız.
      </p>
    );
  }

  const field = "h-12 w-full rounded-xl border border-border bg-card px-4 outline-none focus:border-primary";
  const area = "w-full resize-y rounded-xl border border-border bg-card p-3 outline-none focus:border-primary";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Ad soyad
        <input value={values.complainantName} onChange={(e) => set("complainantName")(e.target.value)} autoComplete="name" className={`${field} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        E-posta
        <input type="email" value={values.complainantEmail} onChange={(e) => set("complainantEmail")(e.target.value)} autoComplete="email" inputMode="email" className={`${field} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Telif hakkı sahibi olduğun eser
        <textarea value={values.copyrightedWork} onChange={(e) => set("copyrightedWork")(e.target.value)} rows={3} className={`${area} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        İhlal edildiğini düşündüğün içeriğin adresi (bağlantı)
        <textarea value={values.infringingLocation} onChange={(e) => set("infringingLocation")(e.target.value)} rows={2} className={`${area} font-normal`} />
      </label>

      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input type="checkbox" checked={goodFaith} onChange={(e) => setGoodFaith(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" />
        <span>Şikayet ettiğim kullanımın telif hakkı sahibi, temsilcisi ya da yasa tarafından yetkilendirilmiş olmadığına iyi niyetle inanıyorum.</span>
      </label>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input type="checkbox" checked={accuracy} onChange={(e) => setAccuracy(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" />
        <span>Bu bildirimdeki bilgilerin doğru olduğunu ve telif hakkı sahibi adına hareket etmeye yetkili olduğumu beyan ederim.</span>
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Elektronik imza (adını yaz)
        <input value={values.signature} onChange={(e) => set("signature")(e.target.value)} className={`${field} font-normal`} />
      </label>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={submitting} className="h-12 rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-50">
        {submitting ? "Gönderiliyor…" : "Talebi gönder"}
      </button>
    </form>
  );
}
