"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, Clock, LogOut, Mail, Send } from "lucide-react";
import { APPEAL_MESSAGE_MAX, APPEAL_MESSAGE_MIN, SANCTION_APPEAL_LABELS, type SanctionAppealStatus } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";

interface AccountBlockedScreenProps {
  reason: string | null;
  expiresAt: string | null;
  email: string | null;
  username?: string | null;
  sanctionId: number | null;
  appealStatus: SanctionAppealStatus | null;
  appealMessage: string | null;
  appealSubmittedAt: string | null;
  appealReviewNote: string | null;
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short" });
}

const APPEAL_ERRORS: Record<string, string> = {
  invalid_message: `İtiraz metni ${APPEAL_MESSAGE_MIN}–${APPEAL_MESSAGE_MAX} karakter olmalı.`,
  already_appealed: "Bu ban için zaten bir itirazın var.",
  not_active: "Bu yaptırım artık etkin değil.",
  not_found: "Ban kaydı bulunamadı.",
};

/**
 * Yasaklı hesap için tam ekran. Normal site arayüzü ve API'leri kapalıdır; kullanıcı yalnızca
 * ban türünü, gerekçesini, bitiş tarihini ve itiraz yolunu görür. Geçici banın süresi dolunca
 * veya itiraz kabul edilince sunucu kısıtı kendiliğinden kaldırır.
 */
export function AccountBlockedScreen({
  reason,
  expiresAt,
  email,
  username,
  sanctionId,
  appealStatus,
  appealMessage,
  appealSubmittedAt,
  appealReviewNote,
}: AccountBlockedScreenProps) {
  const router = useRouter();
  const until = formatDate(expiresAt);
  const permanent = !expiresAt;
  const handle = username?.trim() || null;

  // İtiraz formu: yalnızca aktif ban varsa ve daha önce kabul edilmemiş/incelenmemiş itiraz yoksa.
  const [status, setStatus] = useState<SanctionAppealStatus | null>(appealStatus);
  const [message, setMessage] = useState("");
  const [submittedAt, setSubmittedAt] = useState(appealSubmittedAt);
  const [submittedMessage, setSubmittedMessage] = useState(appealMessage);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const canAppeal = sanctionId !== null && status !== "pending" && status !== "approved";
  const trimmed = message.trim();
  const tooShort = trimmed.length < APPEAL_MESSAGE_MIN;

  async function submitAppeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || sanctionId === null || tooShort) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/account/appeal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sanctionId, message: trimmed }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError((data.error && APPEAL_ERRORS[data.error]) || "İtiraz gönderilemedi. Tekrar dene.");
        return;
      }
      setStatus("pending");
      setSubmittedAt(new Date().toISOString());
      setSubmittedMessage(trimmed);
      setSent(true);
      setFormOpen(false);
      setMessage("");
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  async function signOut() {
    await authClient.signOut().catch(() => undefined);
    router.push("/giris");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <section className="w-full max-w-lg overflow-hidden rounded-surface border border-destructive/25 bg-card shadow-float">
        <div className="h-1.5 w-full bg-destructive" aria-hidden="true" />
        <div className="flex flex-col items-center gap-4 p-6 text-center sm:p-9">
          <span
            className="grid size-16 place-items-center rounded-surface bg-destructive/12 text-destructive"
            aria-hidden="true"
          >
            <Ban className="size-8" />
          </span>
          <div>
            <p className="kicker justify-center text-destructive">Hesap erişimi kapalı</p>
            <h1 className="mt-1 flex flex-wrap items-center justify-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
              <span>Hesabın yasaklandı</span>
              <span className="inline-flex h-6 items-center gap-1 rounded-item bg-destructive/12 px-2 text-[0.68rem] font-semibold text-destructive">
                <Ban className="size-3.5" aria-hidden="true" />
                Banlı
              </span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {handle ? (
                <span className="font-semibold text-foreground">@{handle}</span>
              ) : email ? (
                <span className="font-semibold text-foreground">{email}</span>
              ) : (
                "Bu hesap"
              )}{" "}
              için platform erişimi kaldırıldı. Topluluk kurallarını ihlal ettiği değerlendirilen
              hesaplar bu ekranla karşılaşır; bu sırada site özellikleri kullanılamaz.
            </p>
          </div>

          <dl className="w-full divide-y divide-border overflow-hidden rounded-surface border border-border bg-muted/40 text-left">
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Ban türü
              </dt>
              <dd className="mt-0.5 text-sm font-medium">{permanent ? "Kalıcı ban" : "Geçici ban"}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Gerekçe
              </dt>
              <dd className="mt-0.5 break-words text-sm font-medium">
                {reason?.trim() || "Belirtilmedi"}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-muted-foreground">
                Bitiş
              </dt>
              <dd className="mt-0.5 text-sm font-medium">{until ?? "Süresiz (kalıcı)"}</dd>
            </div>
          </dl>

          {status ? (
            <div
              role="status"
              className="w-full rounded-surface border border-border bg-muted/40 p-4 text-left text-sm"
            >
              <p className="flex items-center gap-2 font-semibold">
                <Clock className="size-4" aria-hidden="true" />
                İtirazın: {SANCTION_APPEAL_LABELS[status]}
              </p>
              {submittedMessage ? (
                <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">
                  “{submittedMessage}”
                </p>
              ) : null}
              {formatDate(submittedAt) ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Gönderim: {formatDate(submittedAt)}
                </p>
              ) : null}
              {status === "rejected" ? (
                <>
                  {appealReviewNote?.trim() ? (
                    <p className="mt-2 text-xs text-muted-foreground">Not: {appealReviewNote}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Yeni bilgi veya belge varsa yeniden itiraz edebilirsin.
                  </p>
                </>
              ) : status === "pending" ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Yönetim ekibi itirazını inceleyecek. Sonuç hesabına bildirim olarak gelecek.
                </p>
              ) : null}
            </div>
          ) : null}

          {sent ? (
            <p role="status" className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
              İtirazın alındı.
            </p>
          ) : null}

          {canAppeal && formOpen ? (
            <form onSubmit={submitAppeal} className="flex w-full flex-col gap-2.5 text-left">
              <label className="text-sm font-semibold" htmlFor="ban-appeal-message">
                İtiraz gerekçen
              </label>
              <textarea
                id="ban-appeal-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={4}
                maxLength={APPEAL_MESSAGE_MAX}
                required
                aria-describedby="ban-appeal-hint"
                placeholder="Banın neden hatalı olduğunu kısaca anlat."
                className="w-full rounded-control border border-border bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p id="ban-appeal-hint" className="text-xs text-muted-foreground">
                En az {APPEAL_MESSAGE_MIN}, en fazla {APPEAL_MESSAGE_MAX} karakter.
              </p>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting || tooShort}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <Send className="size-4" aria-hidden="true" />
                  {submitting ? "Gönderiliyor…" : "İtirazı gönder"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setError(null);
                  }}
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center rounded-control border border-border bg-card px-4 text-sm font-semibold"
                >
                  Vazgeç
                </button>
              </div>
            </form>
          ) : canAppeal ? (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <Send className="size-4" aria-hidden="true" />
              {status === "rejected" ? "Yeniden itiraz et" : "İtiraz et"}
            </button>
          ) : null}

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <a
              href="mailto:destek@serialanime.us.ci?subject=Ban%20itiraz%C4%B1"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted sm:flex-1"
            >
              <Mail className="size-4" aria-hidden="true" />
              E-posta ile yaz
            </a>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-control bg-destructive px-4 text-sm font-semibold text-white sm:flex-1"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Çıkış yap
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
