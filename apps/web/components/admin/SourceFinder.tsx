"use client";

import { useState } from "react";
import { Check, Search, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface ScanEpisode {
  episode: number;
  cached: boolean;
  sourceCount: number;
  expiresAt: string | null;
}

interface ScanStatus {
  anime: { id: number; title: string; slug: string; totalEpisodes: number };
  bridge: boolean;
  episodes: ScanEpisode[];
  cachedCount: number;
}

interface ScanResult {
  requested: number;
  skipped: number;
  remaining: number;
  bridge: boolean;
  message?: string;
}

const field = "h-11 w-full rounded-card border border-border bg-muted px-3 text-base";

/**
 * Anime kaynak bulucu.
 *
 * Oynatıcı kaynakları istendiğinde çözer; bu araç aynı işi ÖNCEDEN yapar. Admin animeyi
 * seçer, "Eksikleri tara" der ve sunucu eksik bölümler için çözümleme partisi başlatır.
 * Bölüm kutuları önbellekte kaynak olup olmadığını gösterir; işlem ilerledikçe yenilenir.
 */
export function SourceFinder() {
  const [animeId, setAnimeId] = useState("");
  const [status, setStatus] = useState<ScanStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);

  async function loadStatus(): Promise<ScanStatus | null> {
    const response = await fetch(`/api/admin/source-scan?animeId=${encodeURIComponent(animeId.trim())}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json().catch(() => null)) as ScanStatus | null;
  }

  async function check() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const next = await loadStatus();
      if (!next) {
        setStatus(null);
        setError("Anime bulunamadı. AniList kimliğini kontrol et.");
        return;
      }
      setStatus(next);
    } finally {
      setBusy(false);
    }
  }

  async function scan() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const response = await fetch("/api/admin/source-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: Number(animeId.trim()), limit: 8 }),
      });
      const data = (await response.json().catch(() => ({}))) as ScanResult & { error?: string };
      if (!response.ok) {
        setError(
          data.error === "no_episodes"
            ? "Bu animenin bölüm bilgisi yok; önce katalog künyesini doldur."
            : "Tarama başlatılamadı. Tekrar dene.",
        );
        return;
      }
      if (data.message === "bridge_unconfigured") {
        setError("Çözücü köprüsü yapılandırılmamış (PLAYER_GITHUB_TOKEN). Tarama başlatılamaz.");
        return;
      }
      setReport(
        `${data.requested} bölüm için tarama başlatıldı.${data.remaining > 0 ? ` Sırada ${data.remaining} bölüm var; birkaç dakika sonra tekrar tara.` : " Tüm eksik bölümler sıraya alındı."}`,
      );
      const next = await loadStatus();
      if (next) setStatus(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-card border border-border bg-card p-4 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
          AniList anime kimliği
          <input
            className={field}
            inputMode="numeric"
            placeholder="Örn. 21 (One Piece)"
            value={animeId}
            onChange={(event) => setAnimeId(event.target.value.replace(/[^0-9]/g, ""))}
            aria-label="Anime kimliği"
          />
        </label>
        <button
          type="button"
          disabled={busy || animeId.trim() === ""}
          onClick={() => void check()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-muted px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Search className="size-4" aria-hidden="true" />
          Durumu getir
        </button>
        <button
          type="button"
          disabled={busy || animeId.trim() === ""}
          onClick={() => void scan()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Taranıyor…" : "Eksikleri tara"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="inline-flex items-start gap-2 rounded-card border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
      {report ? (
        <p role="status" className="rounded-card border border-border bg-muted p-3 text-sm">
          {report}
        </p>
      ) : null}

      {status ? (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{status.anime.title}</p>
              <p className="text-xs text-muted-foreground">
                {status.cachedCount} / {status.anime.totalEpisodes} bölüm hazır
                {status.bridge ? "" : " · çözücü köprüsü kapalı"}
              </p>
            </div>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-wide",
                status.cachedCount === status.anime.totalEpisodes && status.anime.totalEpisodes > 0
                  ? "bg-success/15 text-success"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {status.cachedCount === status.anime.totalEpisodes && status.anime.totalEpisodes > 0 ? "Tamam" : "Eksik var"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5" aria-label="Bölüm kaynak durumu">
            {status.episodes.map((episode) => (
              <span
                key={episode.episode}
                title={
                  episode.cached
                    ? `${episode.episode}. bölüm · ${episode.sourceCount} kaynak`
                    : `${episode.episode}. bölüm · kaynak yok`
                }
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border px-1.5 text-xs font-semibold tabular-nums",
                  episode.cached
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-border bg-muted text-muted-foreground",
                )}
              >
                {episode.cached ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : null}
                {episode.episode}
              </span>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Yeşil kutular oynatıcının önbelleğinde kaynak bulunduğunu gösterir. Tarama GitHub Actions üzerinde
            çalışır; her istekte en fazla 8 eksik bölüm sıraya alınır.
          </p>
        </div>
      ) : null}
    </div>
  );
}
