"use client";

import { useState, type FormEvent } from "react";
import { Clapperboard, Loader2, Radar, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/core/cn";

type ScanState = "ready" | "empty" | "pending" | "unconfigured" | "error";

interface EpisodeStatus {
  episode: number;
  state: ScanState;
  provider: string | null;
  sourceCount: number;
  expiresAt: string | null;
}

interface ScanResult {
  animeId: number;
  title: string;
  canDispatch: boolean;
  statuses: EpisodeStatus[];
}

const STATE_LABEL: Record<ScanState, string> = {
  ready: "Hazır",
  empty: "Kaynak yok",
  pending: "Taranıyor",
  unconfigured: "Çözümleyici kapalı",
  error: "Başlatılamadı",
};

const STATE_CLASS: Record<ScanState, string> = {
  ready: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  empty: "bg-muted text-muted-foreground",
  pending: "bg-accent-soft text-primary",
  unconfigured: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  error: "bg-destructive/12 text-destructive",
};

const ERROR_TEXT: Record<string, string> = {
  unauthorized: "Bu işlem için giriş yapmalısın.",
  forbidden: "Katalog düzenleme iznin yok.",
  invalid_anime: "Anime kimliği geçersiz.",
  invalid_range: "Bölüm aralığı geçersiz.",
  range_too_large: "Tek seferde en fazla 10 bölüm taranabilir.",
  not_found: "Bu kimlikle bir anime bulunamadı.",
};

/**
 * Kaynak bulucu: oynatıcının kullandığı çözümleyiciyi bölüm aralığı için tetikler ve her bölümün
 * önbellek durumunu gösterir. Yeni bir kazıyıcı değildir — oynatıcıyla aynı yolu kullanır,
 * dolayısıyla burada "Hazır" görünen bölüm oynatıcıda da açılır.
 */
export function SourceFinder() {
  const [animeId, setAnimeId] = useState("");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("1");
  const [busy, setBusy] = useState<null | "scan" | "check">(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function run(dispatch: boolean) {
    setBusy(dispatch ? "scan" : "check");
    setError(null);
    try {
      const response = await fetch("/api/admin/player-resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animeId: Number(animeId),
          from: Number(from),
          to: Number(to),
          dispatch,
        }),
        cache: "no-store",
      });
      const data = (await response.json().catch(() => ({}))) as ScanResult & { error?: string };
      if (!response.ok) {
        setError(ERROR_TEXT[data.error ?? ""] ?? "Tarama başlatılamadı. Tekrar dene.");
        return;
      }
      setResult(data);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
          Anime kimliği
          <input
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={animeId}
            onChange={(event) => setAnimeId(event.target.value)}
            placeholder="ör. 21"
            className="h-10 w-28 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
          İlk bölüm
          <input
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="h-10 w-24 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
          Son bölüm
          <input
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="h-10 w-24 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground tabular-nums"
          />
        </label>

        <button
          type="submit"
          disabled={busy !== null}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy === "scan" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Radar className="size-4" aria-hidden="true" />}
          Taramayı başlat
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void run(false)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60"
        >
          {busy === "check" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Yalnızca durumu göster
        </button>
      </form>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Tarama, oynatıcının kullandığı çözümleyiciyi tetikler; sonuç birkaç saniye içinde önbelleğe düşer.
        Tek seferde en fazla 10 bölüm taranır.
      </p>

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="rounded-xl border border-border bg-card">
          <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
            <Clapperboard className="size-4 text-muted-foreground" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">
              #{result.animeId} · {result.title}
            </p>
            {!result.canDispatch ? (
              <span className="rounded-full bg-amber-500/12 px-2.5 py-1 text-[0.7rem] font-semibold text-amber-600 dark:text-amber-400">
                PLAYER_GITHUB_TOKEN yok · yalnızca önbellek
              </span>
            ) : null}
          </header>

          <ul className="divide-y divide-border">
            {result.statuses.map((status) => (
              <li key={status.episode} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <span className="w-16 font-semibold tabular-nums">{status.episode}. bölüm</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold", STATE_CLASS[status.state])}>
                  {STATE_LABEL[status.state]}
                </span>
                {status.state === "ready" ? (
                  <span className="text-xs text-muted-foreground">
                    {status.sourceCount} kaynak{status.provider ? ` · ${status.provider}` : ""}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
