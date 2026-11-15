"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Database,
  DownloadCloud,
  ImageDown,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/core/cn";

interface ImportResult {
  total: number;
  processed: number;
  inserted: number;
  nextOffset: number | null;
  skipped: Record<string, number>;
}

interface HydrateResult {
  updated: number;
  processed: number;
  remaining: number;
  rateLimited: boolean;
}

interface SearchHit {
  anilistId: number;
  title: string;
  format: string | null;
  seasonYear: number | null;
  episodes: number | null;
  coverUrl: string | null;
  isAdult: boolean;
  inCatalog: boolean;
}

interface ImportMediaResult {
  ok: boolean;
  id: number | null;
  slug: string | null;
  title: string | null;
  reason?: string;
}

type Busy = "idle" | "import" | "hydrate" | "search" | "reset";

async function callApi<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/admin/catalog-import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
  return data;
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">{Math.round(value)}%</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
        <div className="accent-gradient h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[var(--radius-field)] border border-line bg-surface-2/50 px-3 py-2">
      <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-display text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}

const buttonBase =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Katalog doldurma araçları: arşiv künyesi içe aktarma, AniList hidrasyonu ve tek kayıt ekleme.
 * İşler turlar hâlinde çalışır (uç nokta süre bütçeli); panel her turu sırayla çağırıp ilerlemeyi gösterir.
 */
export function CatalogManager() {
  const [busy, setBusy] = useState<Busy>("idle");
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const running = useRef(false);

  const [importOffset, setImportOffset] = useState(0);
  const [importTotal, setImportTotal] = useState<number | null>(null);
  const [imported, setImported] = useState(0);
  const [importDone, setImportDone] = useState(false);

  const [hydrated, setHydrated] = useState(0);
  const [hydrateRemaining, setHydrateRemaining] = useState<number | null>(null);
  const [hydrateDone, setHydrateDone] = useState(false);

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [lastImported, setLastImported] = useState<ImportMediaResult | null>(null);

  function note(line: string) {
    setLog((current) => [line, ...current].slice(0, 6));
  }

  async function runArchiveImport() {
    if (running.current) return;
    running.current = true;
    setBusy("import");
    setError(null);
    setImportDone(false);
    let offset = importOffset;
    try {
      // Uç nokta tur başına 500 kayıt işler; bitene kadar turlar zincirlenir.
      for (;;) {
        const result = await callApi<ImportResult>({ action: "import", offset });
        setImportTotal(result.total);
        setImported((current) => current + result.inserted);
        offset = result.nextOffset ?? offset + result.processed;
        setImportOffset(offset);
        if (result.nextOffset === null) {
          setImportDone(true);
          note(`Arşiv aktarımı tamamlandı · ${result.total} kayıt tarandı.`);
          break;
        }
        note(`Tur tamam: ${offset}/${result.total} tarandı.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "İçe aktarma başarısız.");
    } finally {
      running.current = false;
      setBusy("idle");
    }
  }

  async function runHydrate() {
    if (running.current) return;
    running.current = true;
    setBusy("hydrate");
    setError(null);
    setHydrateDone(false);
    try {
      for (;;) {
        const result = await callApi<HydrateResult>({ action: "hydrate" });
        setHydrated((current) => current + result.updated);
        setHydrateRemaining(result.remaining);
        if (result.remaining === 0) {
          setHydrateDone(true);
          note("Hidrasyon tamamlandı: eksik kapak kalmadı.");
          break;
        }
        if (result.rateLimited) {
          note(`AniList hız sınırı: ${result.remaining} kayıt kaldı, biraz bekleyip tekrar başlat.`);
          break;
        }
        note(`Tur tamam: ${result.updated} kayıt güncellendi · ${result.remaining} kaldı.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Hidrasyon başarısız.");
    } finally {
      running.current = false;
      setBusy("idle");
    }
  }

  async function resetCursor() {
    setBusy("reset");
    setError(null);
    try {
      await callApi({ action: "reset_hydrate" });
      setHydrated(0);
      setHydrateRemaining(null);
      setHydrateDone(false);
      note("Hidrasyon imleci başa alındı.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sıfırlanamadı.");
    } finally {
      setBusy("idle");
    }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    setBusy("search");
    setError(null);
    setLastImported(null);
    try {
      const data = await callApi<{ results: SearchHit[] }>({ action: "search", query });
      setHits(data.results);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Arama başarısız.");
      setHits([]);
    } finally {
      setBusy("idle");
    }
  }

  async function importMedia(hit: SearchHit) {
    setImportingId(hit.anilistId);
    setError(null);
    try {
      const result = await callApi<ImportMediaResult>({ action: "import_media", anilistId: hit.anilistId });
      if (!result.ok) throw new Error(result.reason === "not_found" ? "AniList kaydı bulunamadı." : "Kayıt eklenemedi.");
      setLastImported(result);
      setHits((current) => current?.map((item) => (item.anilistId === hit.anilistId ? { ...item, inCatalog: true } : item)) ?? null);
      note(`${result.title ?? hit.title} kataloğa eklendi.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kayıt eklenemedi.");
    } finally {
      setImportingId(null);
    }
  }

  const importPercent = importTotal ? ((importOffset / importTotal) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius-field)] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1 · Arşiv künyesi */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent">
              <Database className="size-4" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold">Arşiv kataloğunu içe aktar</h3>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Hazır künye dosyasını <code className="rounded bg-surface-2 px-1">anime</code> tablosuna ekler. Var olan kayıtların üzerine
            yazmaz; tekrar çalıştırmak güvenlidir.
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Toplam" value={importTotal?.toLocaleString("tr-TR") ?? "—"} />
            <Stat label="Taranan" value={importOffset.toLocaleString("tr-TR")} />
            <Stat label="Eklenen" value={imported.toLocaleString("tr-TR")} />
          </div>

          {importTotal ? <Progress value={importPercent} label="İçe aktarma" /> : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runArchiveImport()}
              disabled={busy !== "idle"}
              className={cn(buttonBase, "bg-accent text-accent-fg hover:bg-accent-hover")}
            >
              {busy === "import" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <DownloadCloud className="size-4" aria-hidden="true" />}
              {busy === "import" ? "Aktarılıyor…" : importOffset > 0 && !importDone ? "Devam et" : "İçe aktarmayı başlat"}
            </button>
            {importDone ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Tamamlandı
              </span>
            ) : null}
          </div>
          {importDone ? <p className="mt-2 text-xs text-muted-foreground">Sıradaki adım: kapak ve özetleri AniList&apos;ten doldur.</p> : null}
        </section>

        {/* 2 · AniList hidrasyonu */}
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent">
              <ImageDown className="size-4" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold">AniList ile doldur</h3>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Kapak, özet, stüdyo, puan ve popülerliği AniList&apos;ten çeker. Tur başına ~45 saniye çalışır; kalan varsa düğmeye
            tekrar basılır.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Güncellenen" value={hydrated.toLocaleString("tr-TR")} />
            <Stat label="Kalan" value={hydrateRemaining === null ? "—" : hydrateRemaining.toLocaleString("tr-TR")} />
          </div>

          {hydrateRemaining !== null && hydrateRemaining > 0 && hydrated + hydrateRemaining > 0 ? (
            <Progress value={(hydrated / (hydrated + hydrateRemaining)) * 100} label="Hidrasyon" />
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void runHydrate()}
              disabled={busy !== "idle" || hydrateDone}
              className={cn(buttonBase, "bg-accent text-accent-fg hover:bg-accent-hover")}
            >
              {busy === "hydrate" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
              {busy === "hydrate" ? "Dolduruluyor…" : "Doldurmayı başlat"}
            </button>
            <button
              type="button"
              onClick={() => void resetCursor()}
              disabled={busy !== "idle"}
              className={cn(buttonBase, "border border-line bg-surface text-muted-foreground hover:text-fg")}
            >
              {busy === "reset" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-4" aria-hidden="true" />}
              İmleci sıfırla
            </button>
            {hydrateDone ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Tamamlandı
              </span>
            ) : null}
          </div>
        </section>
      </div>

      {/* 3 · Tek kayıt */}
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent">
            <Search className="size-4" aria-hidden="true" />
          </span>
          <h3 className="font-display text-base font-bold">AniList&apos;ten tek anime ekle</h3>
        </div>

        <form onSubmit={search} className="mt-3 flex flex-wrap gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Anime adı yaz (en az 2 karakter)"
            aria-label="AniList'te ara"
            className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-4 text-sm outline-none focus:border-accent"
          />
          <button type="submit" disabled={busy !== "idle" || query.trim().length < 2} className={cn(buttonBase, "bg-accent text-accent-fg hover:bg-accent-hover")}>
            {busy === "search" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
            Ara
          </button>
        </form>

        {lastImported?.ok && lastImported.slug ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 rounded-[var(--radius-field)] border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {lastImported.title} eklendi.
            <Link href={`/anime/${lastImported.slug}`} className="inline-flex items-center gap-1 font-bold underline">
              Sayfayı aç
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </p>
        ) : null}

        {hits === null ? null : hits.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Sonuç bulunamadı. Başka bir adla dene.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line/70">
            {hits.map((hit) => (
              <li key={hit.anilistId} className="flex items-center gap-3 py-2.5">
                <span className="relative size-11 shrink-0 overflow-hidden rounded-[var(--radius-field)] bg-surface-2">
                  {hit.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- panelde küçük kapak önizlemesi
                    <img src={hit.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{hit.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[hit.format, hit.seasonYear, hit.episodes ? `${hit.episodes} bölüm` : null, hit.isAdult ? "18+" : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {hit.inCatalog ? (
                  <span className="shrink-0 text-xs font-semibold text-success">Katalogda</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void importMedia(hit)}
                    disabled={importingId !== null}
                    className={cn(buttonBase, "h-8 px-3 text-xs", "border border-accent/40 bg-accent-soft text-accent")}
                  >
                    {importingId === hit.anilistId ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
                    Ekle
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {log.length > 0 ? (
        <section aria-label="İşlem günlüğü" className="rounded-[var(--radius-card)] border border-line bg-surface-2/40 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">İşlem günlüğü</p>
          <ul className="mt-1.5 flex flex-col gap-1 text-xs text-muted-foreground">
            {log.map((line, index) => (
              <li key={`${line}-${index}`} className="truncate">
                • {line}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
