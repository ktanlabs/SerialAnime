"use client";

import { useState } from "react";

interface SourceRow {
  id: number;
  episode: number;
  kind: string;
  url: string;
  label: string;
  licenseHolder: string;
  licenseProof: string;
  enabled: boolean;
  disabledReason: string | null;
}

const ERRORS: Record<string, string> = {
  invalid_body: "AniList kimliği ve bölüm numarasını gir.",
  invalid_query: "Geçerli bir AniList kimliği gir.",
  invalid_episode: "Bölüm numarası 1–5000 arasında bir tam sayı olmalı.",
  invalid_kind: "Kaynak türü geçersiz.",
  invalid_url: "Adres https:// ile başlamalı (YouTube için 11 karakterlik video kimliği).",
  invalid_label: "Etiket 1–60 karakter olmalı.",
  license_holder_required: "Hak sahibini yaz (en az 2 karakter).",
  license_proof_required: "Hakkı belgeleyen kaydı yaz (sözleşme/izin referansı, en az 10 karakter). Belge olmadan kaynak eklenemez.",
  invalid_subtitles: "Altyazılar https adresli .vtt dosyaları olmalı; dil kodu ör. tr.",
  invalid_markers: "İntro başlangıcı ve bitişi birlikte girilmeli; başlangıç bitişten küçük olmalı.",
  anime_not_found: "Bu AniList kimliğiyle katalogda anime yok.",
  reason_required: "Kapatma nedenini yaz.",
  forbidden: "Bu işlem için yetkin yok.",
};
const GENERIC_ERROR = "İşlem yapılamadı. Tekrar dene.";

const field = "h-11 w-full rounded-card border border-line bg-surface-2 px-3 text-base";

/** Lisanslı video kaynaklarını ekleme/listeleme/kapatma. Hak sahibi ve belge alanları ZORUNLU (sunucu da zorlar). */
export function VideoSourceManager() {
  const [anilistId, setAnilistId] = useState("");
  const [episode, setEpisode] = useState("1");
  const [kind, setKind] = useState("file");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [licenseHolder, setLicenseHolder] = useState("");
  const [licenseProof, setLicenseProof] = useState("");
  const [subtitleUrl, setSubtitleUrl] = useState("");
  const [introStart, setIntroStart] = useState("");
  const [introEnd, setIntroEnd] = useState("");
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [animeTitle, setAnimeTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fail = (code?: string) => setMessage({ tone: "danger", text: (code && ERRORS[code]) || GENERIC_ERROR });

  async function load() {
    const response = await fetch(`/api/admin/video-sources?anilistId=${encodeURIComponent(anilistId)}`);
    const data = (await response.json().catch(() => ({}))) as { error?: string; anime?: { title: string }; sources?: SourceRow[] };
    if (!response.ok || !data.sources) {
      setSources(null);
      fail(data.error);
      return;
    }
    setAnimeTitle(data.anime?.title ?? "");
    setSources(data.sources);
  }

  async function add() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/video-sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anilistId: Number(anilistId),
          episode: Number(episode),
          kind,
          url,
          label,
          licenseHolder,
          licenseProof,
          subtitles: subtitleUrl.trim() ? [{ language: "tr", label: "Türkçe", url: subtitleUrl.trim() }] : [],
          introStartSec: introStart,
          introEndSec: introEnd,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) return fail(data.error);
      setUrl("");
      setLabel("");
      setSubtitleUrl("");
      setMessage({ tone: "success", text: "Kaynak eklendi." });
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setBusy(false);
    }
  }

  async function setEnabled(id: number, enabled: boolean) {
    const reason = enabled ? "" : (window.prompt("Kapatma nedeni (ör. hak sahibi bildirimi):") ?? "").trim();
    if (!enabled && reason === "") return;
    const response = await fetch(`/api/admin/video-sources/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, reason }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) return fail(data.error);
    await load();
  }

  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <p className="text-sm text-muted">
        Yalnızca hakkına sahip olduğun ya da lisans aldığın içeriği ekle. Hak sahibi ve belge kaydı zorunludur; kaynak kapatılırsa kayıt arşivde
        kalır, otomatik geri açılmaz.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <input className={field} inputMode="numeric" placeholder="AniList kimliği" value={anilistId} onChange={(e) => setAnilistId(e.target.value)} aria-label="AniList kimliği" />
        <input className={field} inputMode="numeric" placeholder="Bölüm" value={episode} onChange={(e) => setEpisode(e.target.value)} aria-label="Bölüm numarası" />
        <select className={field} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kaynak türü">
          <option value="file">Dosya (MP4/WebM)</option>
          <option value="hls">Akış (HLS .m3u8)</option>
          <option value="youtube">YouTube (kimlik)</option>
        </select>
        <input className={field} placeholder="Etiket (isteğe bağlı)" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Etiket" />
      </div>
      <input className={field} placeholder={kind === "youtube" ? "YouTube video kimliği (11 karakter)" : "https://… video adresi"} value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Video adresi" />
      <input className={field} placeholder="Hak sahibi (ör. yapım şirketi)" value={licenseHolder} onChange={(e) => setLicenseHolder(e.target.value)} aria-label="Hak sahibi" />
      <textarea
        className="min-h-20 w-full rounded-card border border-line bg-surface-2 px-3 py-2 text-base"
        placeholder="Hakkı belgeleyen kayıt (sözleşme/izin no, tarih, belge bağlantısı)"
        value={licenseProof}
        onChange={(e) => setLicenseProof(e.target.value)}
        aria-label="Lisans belgesi"
      />
      <input className={field} placeholder="Türkçe altyazı (.vtt https adresi, isteğe bağlı)" value={subtitleUrl} onChange={(e) => setSubtitleUrl(e.target.value)} aria-label="Altyazı adresi" />
      <div className="grid grid-cols-2 gap-2">
        <input className={field} inputMode="numeric" placeholder="İntro başı (sn)" value={introStart} onChange={(e) => setIntroStart(e.target.value)} aria-label="İntro başlangıcı" />
        <input className={field} inputMode="numeric" placeholder="İntro sonu (sn)" value={introEnd} onChange={(e) => setIntroEnd(e.target.value)} aria-label="İntro bitişi" />
      </div>

      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => void add()} className="h-11 flex-1 rounded-full bg-accent text-sm font-semibold text-accent-fg disabled:opacity-50">
          {busy ? "Ekleniyor…" : "Kaynak ekle"}
        </button>
        <button type="button" onClick={() => void load()} className="h-11 rounded-full bg-surface-2 px-5 text-sm font-semibold">
          Listele
        </button>
      </div>

      {message ? (
        <p role="status" className={`text-sm ${message.tone === "danger" ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      ) : null}

      {sources ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{animeTitle}</p>
          {sources.length === 0 ? <p className="text-sm text-muted">Bu animede kayıtlı kaynak yok.</p> : null}
          {sources.map((source) => (
            <div key={source.id} className="flex flex-col gap-1 rounded-card bg-surface-2 p-3 text-sm">
              <p className="font-semibold">
                {source.episode}. bölüm · {source.label} · {source.kind} {source.enabled ? "" : "· KAPALI"}
              </p>
              <p className="break-all text-muted">{source.url}</p>
              <p className="text-muted">
                Hak sahibi: {source.licenseHolder} — {source.licenseProof}
              </p>
              {source.disabledReason ? <p className="text-danger">Kapatma nedeni: {source.disabledReason}</p> : null}
              <button
                type="button"
                onClick={() => void setEnabled(source.id, !source.enabled)}
                className="mt-1 h-10 self-start rounded-full bg-surface px-4 text-sm font-semibold"
              >
                {source.enabled ? "Kapat" : "Yeniden aç"}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
