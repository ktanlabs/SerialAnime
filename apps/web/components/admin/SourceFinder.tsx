"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clapperboard,
  Clock3,
  Copy,
  ImagePlus,
  Loader2,
  Radar,
  RefreshCw,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { cn } from "@/lib/core/cn";

/* ------------------------------------------------------------------ tipler */

type ScanState = "ready" | "empty" | "pending" | "unconfigured" | "error";

interface AdminAnimeHit {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  episodes: number | null;
  format: string | null;
  seasonYear: number | null;
  isAdult: boolean;
}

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
  coverUrl: string | null;
  episodeCount: number | null;
  canDispatch: boolean;
  statuses: EpisodeStatus[];
  summary: { total: number; ready: number; pending: number; empty: number; unconfigured: number; error: number };
}

interface CoverResult {
  configured: boolean;
  withStill: number;
  total: number;
}

/* ---------------------------------------------------------------- yardımcı */

const MAX_SCAN_EPISODES = 50;
const RECENT_KEY = "serialanime.admin.sourceFinder.recent";
const POLL_MS = 6_000;
const POLL_LIMIT = 20;

const STATE_LABEL: Record<ScanState, string> = {
  ready: "Hazır",
  empty: "Kaynak yok",
  pending: "Taranıyor",
  unconfigured: "Çözümleyici kapalı",
  error: "Başlatılamadı",
};

const STATE_CLASS: Record<ScanState, string> = {
  ready: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  empty: "bg-muted text-muted-foreground",
  pending: "bg-accent-soft text-primary",
  unconfigured: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  error: "bg-destructive/12 text-destructive",
};

const STATE_DOT: Record<ScanState, string> = {
  ready: "bg-emerald-500",
  empty: "bg-muted-foreground/40",
  pending: "bg-primary animate-pulse",
  unconfigured: "bg-amber-500",
  error: "bg-destructive",
};

const ERROR_TEXT: Record<string, string> = {
  unauthorized: "Bu işlem için giriş yapmalısın.",
  forbidden: "Katalog düzenleme iznin yok.",
  invalid_anime: "Anime seçilmedi ya da kimlik geçersiz.",
  invalid_range: "Bölüm aralığı geçersiz.",
  range_too_large: `Tek seferde en fazla ${MAX_SCAN_EPISODES} bölüm taranabilir.`,
  not_found: "Bu kimlikle bir anime bulunamadı.",
  tmdb_failed: "Kapaklar alınamadı. TMDB anahtarı yoksa bölüm kartları anime kapağını kullanır.",
};

function clampEpisode(value: number, max: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(Math.round(value), 1), Math.max(max, 1));
}

function formatExpiry(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function readRecent(): AdminAnimeHit[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AdminAnimeHit => typeof item === "object" && item !== null && typeof (item as AdminAnimeHit).id === "number")
      .slice(0, 5);
  } catch {
    return [];
  }
}

function writeRecent(item: AdminAnimeHit) {
  try {
    const next = [item, ...readRecent().filter((entry) => entry.id !== item.id)].slice(0, 5);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* depolama kapalıysa sorun değil */
  }
}

/* --------------------------------------------------------------- bileşen */

/**
 * Kaynak bulucu (yönetici).
 *
 * Akış: başlıkla anime ara → seç → bölüm aralığını belirle (en fazla 50) → tara.
 * Oynatıcının kullandığı çözümleyici tetiklenir; her bölümün önbellek durumu tek ekranda
 * görünür. Tarama sonrası bekleyen bölümler için durum kendiliğinden yenilenir.
 */
export function SourceFinder({ initialAnime = null }: { initialAnime?: AdminAnimeHit | null }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<AdminAnimeHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [recent, setRecent] = useState<AdminAnimeHit[]>([]);
  const [open, setOpen] = useState(false);

  const [selected, setSelected] = useState<AdminAnimeHit | null>(initialAnime);
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState(() =>
    String(Math.max(1, Math.min(initialAnime?.episodes && initialAnime.episodes > 0 ? initialAnime.episodes : 12, MAX_SCAN_EPISODES))),
  );

  const [busy, setBusy] = useState<null | "scan" | "check" | "covers">(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [covers, setCovers] = useState<CoverResult | null>(null);
  const [filter, setFilter] = useState<"all" | "ready" | "pending" | "missing">("all");
  const [copied, setCopied] = useState(false);
  const [autoPolling, setAutoPolling] = useState(false);

  const searchInput = useRef<HTMLInputElement>(null);
  const pollCount = useRef(0);
  const selectedRef = useRef<AdminAnimeHit | null>(null);
  selectedRef.current = selected;

  useEffect(() => {
    setRecent(readRecent());
  }, []);

  /* ---------------------------------------------------------- arama */

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setHits([]);
      setSearching(false);
      setSearchError(null);
      return;
    }
    let alive = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/admin/anime-search?q=${encodeURIComponent(trimmed)}`, { cache: "no-store" })
        .then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as { results?: AdminAnimeHit[]; error?: string };
          if (!response.ok) throw new Error(ERROR_TEXT[data.error ?? ""] ?? "Arama yapılamadı.");
          return data.results ?? [];
        })
        .then((rows) => {
          if (!alive) return;
          setHits(rows);
          setHighlight(0);
          setSearchError(null);
        })
        .catch((cause: Error) => {
          if (!alive) return;
          setHits([]);
          setSearchError(cause.message || "Arama yapılamadı.");
        })
        .finally(() => {
          if (alive) setSearching(false);
        });
    }, 220);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const pick = useCallback((hit: AdminAnimeHit) => {
    const lastEpisode = Math.min(hit.episodes && hit.episodes > 0 ? hit.episodes : 12, MAX_SCAN_EPISODES);
    setSelected(hit);
    setFrom("1");
    setTo(String(Math.max(1, lastEpisode)));
    setResult(null);
    setCovers(null);
    setError(null);
    setQuery("");
    setHits([]);
    setOpen(false);
    setFilter("all");
    writeRecent(hit);
    setRecent(readRecent());
  }, []);

  /* ---------------------------------------------------------- tarama */

  const run = useCallback(
    async (dispatch: boolean, overrides?: { animeId?: number; from?: number; to?: number }) => {
      const anime = selectedRef.current;
      const animeId = overrides?.animeId ?? anime?.id;
      if (!animeId) {
        setError("Önce bir anime seç.");
        return;
      }
      const start = overrides?.from ?? Number(from);
      const end = overrides?.to ?? Number(to);
      setBusy(dispatch ? "scan" : "check");
      setError(null);
      try {
        const response = await fetch("/api/admin/player-resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ animeId, from: start, to: end, dispatch }),
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as ScanResult & { error?: string };
        if (!response.ok) {
          setError(ERROR_TEXT[data.error ?? ""] ?? "Tarama başlatılamadı. Tekrar dene.");
          return;
        }
        setResult(data);
        pollCount.current = 0;
        setAutoPolling(data.summary.pending > 0);
      } catch {
        setError("Bağlantı kurulamadı. Tekrar dene.");
      } finally {
        setBusy(null);
      }
    },
    [from, to],
  );

  // Bekleyen bölümler varken durum sessizce yenilenir; sonuç "Hazır"a döner.
  useEffect(() => {
    if (!autoPolling || !selected) return;
    const timer = window.setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > POLL_LIMIT) {
        setAutoPolling(false);
        return;
      }
      void fetch("/api/admin/player-resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: selected.id, from: Number(from), to: Number(to), dispatch: false }),
        cache: "no-store",
      })
        .then(async (response) => (response.ok ? ((await response.json()) as ScanResult) : null))
        .then((data) => {
          if (!data) return;
          setResult(data);
          if (data.summary.pending === 0) {
            setAutoPolling(false);
          } else if (data.summary.ready > 0) {
            // Bir kısmı hazır olduysa yeni istekler de tetiklenebilir.
            void fetch("/api/admin/player-resolve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ animeId: selected.id, from: Number(from), to: Number(to), dispatch: true }),
              cache: "no-store",
            }).catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [autoPolling, selected, from, to]);

  async function fetchCovers() {
    if (!selected) return;
    setBusy("covers");
    setError(null);
    try {
      const response = await fetch("/api/admin/episode-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: selected.id }),
      });
      const data = (await response.json().catch(() => ({}))) as CoverResult & { error?: string };
      if (!response.ok) {
        setError(ERROR_TEXT[data.error ?? ""] ?? "Kapaklar alınamadı.");
        return;
      }
      setCovers(data);
    } catch {
      setError("Kapak isteği başarısız oldu.");
    } finally {
      setBusy(null);
    }
  }

  function applyPreset(count: number) {
    const total = selected?.episodes && selected.episodes > 0 ? selected.episodes : count;
    const end = Math.min(total, count, MAX_SCAN_EPISODES);
    setFrom("1");
    setTo(String(Math.max(1, end)));
  }

  function onRangeChange(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
  }

  const rangeInvalid = useMemo(() => {
    const start = Number(from);
    const end = Number(to);
    return !Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end - start + 1 > MAX_SCAN_EPISODES;
  }, [from, to]);

  const visibleStatuses = useMemo(() => {
    if (!result) return [];
    if (filter === "all") return result.statuses;
    if (filter === "missing") return result.statuses.filter((status) => status.state === "empty" || status.state === "error");
    return result.statuses.filter((status) => status.state === filter);
  }, [result, filter]);

  const missingEpisodes = useMemo(
    () => (result?.statuses ?? []).filter((status) => status.state === "empty" || status.state === "error").map((status) => status.episode),
    [result],
  );

  async function copyMissing() {
    if (missingEpisodes.length === 0) return;
    try {
      await navigator.clipboard.writeText(missingEpisodes.join(", "));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch {
      setError("Panoya kopyalanamadı.");
    }
  }

  const readyPercent = result && result.summary.total > 0 ? Math.round((result.summary.ready / result.summary.total) * 100) : 0;
  const suggestions = query.trim().length === 0 ? recent : hits;

  /* ------------------------------------------------------------ görünüm */

  return (
    <div className="flex flex-col gap-4">
      {/* Arama */}
      <div className="relative">
        <label htmlFor="kaynak-anime-ara" className="mb-1.5 block text-xs font-semibold text-muted-foreground">
          Anime ara
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id="kaynak-anime-ara"
            ref={searchInput}
            type="search"
            autoComplete="off"
            value={query}
            placeholder="Başlık, anime kimliği ya da AniList kimliği…"
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setHighlight((value) => Math.min(value + 1, suggestions.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setHighlight((value) => Math.max(value - 1, 0));
              } else if (event.key === "Enter" && suggestions[highlight]) {
                event.preventDefault();
                pick(suggestions[highlight]);
              } else if (event.key === "Escape") {
                setOpen(false);
              }
            }}
            role="combobox"
            aria-expanded={open}
            aria-controls="kaynak-anime-sonuclari"
            aria-autocomplete="list"
            className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-10 text-sm font-medium text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
          />
          {searching ? (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchInput.current?.focus();
              }}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {open && (query.trim().length > 0 || recent.length > 0) ? (
          <div
            id="kaynak-anime-sonuclari"
            role="listbox"
            aria-label="Anime sonuçları"
            className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
          >
            {query.trim().length === 0 && recent.length > 0 ? (
              <p className="px-2 py-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">Son seçilenler</p>
            ) : null}
            {searching && hits.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">Aranıyor…</p>
            ) : suggestions.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">Eşleşen anime bulunamadı.</p>
            ) : (
              suggestions.map((hit, index) => (
                <button
                  key={hit.id}
                  type="button"
                  role="option"
                  aria-selected={index === highlight}
                  onMouseEnter={() => setHighlight(index)}
                  onClick={() => pick(hit)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left",
                    index === highlight ? "bg-accent-soft" : "hover:bg-muted",
                  )}
                >
                  <span
                    className="relative block h-12 w-9 shrink-0 overflow-hidden rounded bg-muted"
                    style={hit.coverColor ? { backgroundColor: hit.coverColor } : undefined}
                  >
                    {hit.coverUrl ? <Image src={hit.coverUrl} alt="" fill unoptimized sizes="36px" className="object-cover" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{hit.title}</span>
                    <span className="block truncate text-[0.7rem] text-muted-foreground">
                      #{hit.id} · {hit.episodes ? `${hit.episodes} bölüm` : "bölüm bilinmiyor"}
                      {hit.seasonYear ? ` · ${hit.seasonYear}` : ""}
                      {hit.isAdult ? " · 18+" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[0.62rem] font-bold text-muted-foreground">
                    {hit.format ?? "—"}
                  </span>
                </button>
              ))
            )}
            {searchError ? <p className="px-2 py-2 text-xs text-destructive">{searchError}</p> : null}
          </div>
        ) : null}
      </div>

      {/* Seçili anime */}
      {selected ? (
        <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
          <div className="flex items-start gap-3">
            <span
              className="relative block h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/10"
              style={selected.coverColor ? { backgroundColor: selected.coverColor } : undefined}
            >
              {selected.coverUrl ? <Image src={selected.coverUrl} alt="" fill unoptimized sizes="56px" className="object-cover" /> : null}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{selected.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                #{selected.id}
                {selected.episodes ? ` · ${selected.episodes} bölüm` : ""}
                {selected.seasonYear ? ` · ${selected.seasonYear}` : ""}
                {selected.format ? ` · ${selected.format}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <a
                  href={`/anime/${selected.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-border px-2 py-1 text-[0.7rem] font-semibold text-muted-foreground hover:text-foreground"
                >
                  Detay sayfası
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setResult(null);
                    setCovers(null);
                    searchInput.current?.focus();
                  }}
                  className="rounded-md border border-border px-2 py-1 text-[0.7rem] font-semibold text-muted-foreground hover:text-foreground"
                >
                  Değiştir
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-6 text-center text-sm text-muted-foreground">
          Başlamak için yukarıdan bir anime ara ve seç.
        </p>
      )}

      {/* Aralık + eylemler */}
      {selected ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-[0.68rem] font-semibold text-muted-foreground">
              İlk bölüm
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={from}
                onChange={(event) => onRangeChange(event.target.value, to)}
                className="h-10 w-24 rounded-lg border border-border bg-background px-3 text-sm font-medium tabular-nums text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-[0.68rem] font-semibold text-muted-foreground">
              Son bölüm
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={to}
                onChange={(event) => onRangeChange(from, event.target.value)}
                className="h-10 w-24 rounded-lg border border-border bg-background px-3 text-sm font-medium tabular-nums text-foreground"
              />
            </label>
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              {[
                { label: "1–12", count: 12 },
                { label: "1–24", count: 24 },
                { label: `Tümü (en çok ${MAX_SCAN_EPISODES})`, count: MAX_SCAN_EPISODES },
              ].map((preset) => (
                <button
                  key={preset.count}
                  type="button"
                  onClick={() => applyPreset(preset.count)}
                  className="h-8 rounded-lg bg-muted px-2.5 text-[0.7rem] font-semibold text-muted-foreground hover:text-foreground"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy !== null || rangeInvalid}
              onClick={() => void run(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy === "scan" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Radar className="size-4" aria-hidden="true" />}
              Taramayı başlat
            </button>
            <button
              type="button"
              disabled={busy !== null || rangeInvalid}
              onClick={() => void run(false)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              {busy === "check" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
              Durumu yenile
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void fetchCovers()}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              {busy === "covers" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
              Kapakları getir (TMDB)
            </button>
          </div>

          <p className="text-[0.7rem] leading-relaxed text-muted-foreground">
            Tarama, oynatıcının kullandığı çözümleyiciyi tetikler; sonuç birkaç saniye içinde önbelleğe düşer.
            Tek seferde en fazla {MAX_SCAN_EPISODES} bölüm taranır
            {selected.episodes ? `; bu anime ${selected.episodes} bölüm.` : "."}
          </p>

          {covers ? (
            <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
              <Clapperboard className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              {covers.configured ? (
                <span>
                  TMDB&apos;den <strong>{covers.total}</strong> bölüm alındı, <strong>{covers.withStill}</strong> tanesinin kendi kapağı var.
                  Detay sayfası bu kapakları kullanacak.
                </span>
              ) : (
                <span>
                  TMDB anahtarı tanımlı değil. <code className="rounded bg-muted px-1">TMDB_API_KEY</code> eklenince her bölümün kendi kapağı gelir;
                  şimdilik anime kapağı kullanılıyor.
                </span>
              )}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      {/* Sonuç */}
      {result ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
            <Clapperboard className="size-4 text-muted-foreground" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">
              {result.title} <span className="text-muted-foreground">· bölüm {result.statuses[0]?.episode}–{result.statuses[result.statuses.length - 1]?.episode}</span>
            </p>
            {autoPolling ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[0.68rem] font-semibold text-primary">
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                İzleniyor
              </span>
            ) : null}
            {!result.canDispatch ? (
              <span className="rounded-full bg-amber-500/12 px-2.5 py-1 text-[0.68rem] font-semibold text-amber-700 dark:text-amber-400">
                PLAYER_GITHUB_TOKEN yok · yalnızca önbellek
              </span>
            ) : null}
          </header>

          <div className="border-b border-border px-3 py-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <p className="font-semibold">
                <span className="text-primary">{result.summary.ready}</span> / {result.summary.total} bölüm hazır
              </p>
              <p className="text-muted-foreground">
                {result.summary.pending} taranıyor · {result.summary.empty} kaynak yok
                {result.summary.error > 0 ? ` · ${result.summary.error} hata` : ""}
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={readyPercent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${readyPercent}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2">
            {(
              [
                { key: "all", label: `Tümü (${result.summary.total})` },
                { key: "ready", label: `Hazır (${result.summary.ready})` },
                { key: "pending", label: `Taranıyor (${result.summary.pending})` },
                { key: "missing", label: `Eksik (${result.summary.empty + result.summary.error})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={filter === tab.key}
                onClick={() => setFilter(tab.key)}
                className={cn(
                  "h-7 rounded-full px-2.5 text-[0.7rem] font-semibold transition-colors",
                  filter === tab.key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
            {missingEpisodes.length > 0 ? (
              <button
                type="button"
                onClick={() => void copyMissing()}
                className="ml-auto inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[0.7rem] font-semibold text-muted-foreground hover:text-foreground"
              >
                {copied ? <Check className="size-3" aria-hidden="true" /> : <Copy className="size-3" aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Eksikleri kopyala"}
              </button>
            ) : null}
          </div>

          <ul className="divide-y divide-border">
            {visibleStatuses.length === 0 ? (
              <li className="px-3 py-4 text-sm text-muted-foreground">Bu süzgeçte bölüm yok.</li>
            ) : (
              visibleStatuses.map((status) => {
                const expiry = formatExpiry(status.expiresAt);
                return (
                  <li key={status.episode} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <span className="w-14 shrink-0 font-semibold tabular-nums">{status.episode}. bölüm</span>
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.68rem] font-semibold", STATE_CLASS[status.state])}>
                      <span className={cn("size-1.5 rounded-full", STATE_DOT[status.state])} aria-hidden="true" />
                      {STATE_LABEL[status.state]}
                    </span>
                    {status.state === "ready" ? (
                      <span className="text-xs text-muted-foreground">
                        {status.sourceCount} kaynak{status.provider ? ` · ${status.provider}` : ""}
                      </span>
                    ) : null}
                    {expiry ? (
                      <span className="inline-flex items-center gap-1 text-[0.68rem] text-muted-foreground">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {expiry}
                      </span>
                    ) : null}
                    {status.state !== "ready" && status.state !== "pending" ? (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void run(true, { animeId: result.animeId, from: status.episode, to: status.episode })}
                        className="ml-auto rounded-md border border-border px-2 py-0.5 text-[0.68rem] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
                      >
                        Tekrar tara
                      </button>
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}

      {rangeInvalid ? <p className="text-xs text-destructive">Aralık 1–{MAX_SCAN_EPISODES} bölüm arasında olmalı (en fazla {MAX_SCAN_EPISODES} bölüm).</p> : null}
    </div>
  );
}
