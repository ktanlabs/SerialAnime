"use client";

import { useState } from "react";
import {
  RELEASE_NOTES_ERROR_MESSAGES,
  RELEASE_NOTES_MAX_ITEMS,
  formatReleaseLabel,
  isReleaseChannel,
  nextReleaseVersion,
  validateReleaseNotes,
  type BumpKind,
  type ReleaseChannel,
} from "@serialanime/shared";

interface ReleasePublisherProps {
  latestVersion: string | null;
}

const KIND_LABELS: Record<BumpKind, string> = {
  patch: "Yama (hata düzeltmeleri)",
  minor: "Küçük sürüm (yeni özellikler)",
  major: "Büyük sürüm (köklü değişiklikler)",
};
const CHANNEL_LABELS: Record<ReleaseChannel, string> = {
  alpha: "Alpha",
  beta: "Beta",
  stable: "Kararlı",
};

const ERRORS: Record<string, string> = {
  not_production: "Sürüm yalnızca canlı (production) dağıtımdan yayınlanabilir.",
  build_unknown: "Bu dağıtımın derleme bilgisi okunamadı; yayınlanamıyor.",
  version_conflict: "Aynı anda başka bir yayın yapıldı. Sayfayı yenileyip tekrar dene.",
  notes_too_many: RELEASE_NOTES_ERROR_MESSAGES.too_many,
  notes_too_long: RELEASE_NOTES_ERROR_MESSAGES.too_long,
  forbidden: "Sürüm yayınlama yetkin yok.",
};
const GENERIC_ERROR = "Yayınlanamadı. Tekrar dene.";

/** Admin panelinden sürüm yayınlama: sürüm numarası otomatik artar, kanal (alpha/beta/kararlı) seçilir. */
export function ReleasePublisher({ latestVersion: initialLatest }: ReleasePublisherProps) {
  const [latestVersion, setLatestVersion] = useState(initialLatest);
  const [kind, setKind] = useState<BumpKind>("patch");
  const [channel, setChannel] = useState<ReleaseChannel>("beta");
  const [notesText, setNotesText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const nextVersion = nextReleaseVersion(latestVersion, kind);
  const lines = notesText.split("\n");
  const notesCheck = validateReleaseNotes(lines);

  async function publish() {
    if (!notesCheck.ok) return;
    setPublishing(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, channel, notes: notesCheck.value }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        release?: { version: string; label: string };
      };
      if (!response.ok || !data.release) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || GENERIC_ERROR });
        return;
      }
      setLatestVersion(data.release.version);
      setNotesText("");
      window.dispatchEvent(new Event("serialanime:check-update")); // bu cihazda hemen göster
      setMessage({
        tone: "success",
        text: `${data.release.label} yayınlandı. Zorunlu “Güncelleme Geldi” ekranı bu cihazda şimdi, diğer cihazlarda en geç bir dakika içinde açılır.`,
      });
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setPublishing(false);
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">
        Son yayın:{" "}
        <span className="font-semibold text-foreground">{latestVersion ?? "henüz yok"}</span>
      </p>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Sürüm türü
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as BumpKind)}
          className="h-11 rounded-xl border border-border bg-bg px-3 font-normal"
        >
          {(Object.keys(KIND_LABELS) as BumpKind[]).map((value) => (
            <option key={value} value={value}>
              {KIND_LABELS[value]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Kanal
        <select
          value={channel}
          onChange={(event) =>
            isReleaseChannel(event.target.value) && setChannel(event.target.value)
          }
          className="h-11 rounded-xl border border-border bg-bg px-3 font-normal"
        >
          {(Object.keys(CHANNEL_LABELS) as ReleaseChannel[]).map((value) => (
            <option key={value} value={value}>
              {CHANNEL_LABELS[value]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Sürüm notları (her satır bir madde, en fazla {RELEASE_NOTES_MAX_ITEMS})
        <textarea
          value={notesText}
          onChange={(event) => setNotesText(event.target.value)}
          rows={4}
          className="resize-y rounded-xl border border-border bg-bg p-3 font-normal outline-none focus:border-primary"
        />
      </label>
      {!notesCheck.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {RELEASE_NOTES_ERROR_MESSAGES[notesCheck.error]}
        </p>
      ) : null}

      <p className="text-sm">
        Yayınlanacak sürüm:{" "}
        <span className="font-semibold">{formatReleaseLabel(nextVersion, channel)}</span>
      </p>

      {message ? (
        <p
          role={message.tone === "danger" ? "alert" : "status"}
          className={`text-sm ${message.tone === "danger" ? "text-destructive" : "text-success"}`}
        >
          {message.text}
        </p>
      ) : null}

      {confirming ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void publish()}
            disabled={publishing || !notesCheck.ok}
            className="h-11 flex-1 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {publishing ? "Yayınlanıyor…" : "Evet, herkese duyur"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 rounded-lg bg-muted text-sm font-semibold"
          >
            Vazgeç
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={!notesCheck.ok}
          className="h-11 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Yayınla
        </button>
      )}
    </div>
  );
}
