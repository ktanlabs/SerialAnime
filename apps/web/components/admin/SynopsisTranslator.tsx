"use client";

import { useState, type FormEvent } from "react";
import { Languages, Loader2, Save, Search } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface SearchResult {
  id: number;
  slug: string;
  displayTitle: string;
  synopsisTr: string | null;
  hasOriginal: boolean;
}

const ERROR_TEXT: Record<string, string> = {
  unauthorized: "Bu işlem için giriş yapmalısın.",
  forbidden: "Katalog düzenleme iznin yok.",
  invalid_body: "İstek geçersiz.",
  too_long: "Özet çok uzun (en fazla 5000 karakter).",
  not_found: "Kayıt bulunamadı.",
};

/**
 * Türkçe özet editörü: katalogda başlık arar, seçilen kaydın Türkçe özetini yazar.
 * Kaydedilen metin detay sayfasında AniList özetinin yerine gösterilir; İngilizce özet
 * veritabanında korunur, hidrasyon onu ezmez.
 */
export function SynopsisTranslator() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<null | "search" | "save">(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function search(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError("Aramak için en az 2 karakter gir.");
      return;
    }
    setBusy("search");
    setError(null);
    setSaved(null);
    try {
      const response = await fetch(`/api/admin/catalog-synopsis?query=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => ({}))) as { results?: SearchResult[]; error?: string };
      if (!response.ok) {
        setError(ERROR_TEXT[data.error ?? ""] ?? "Arama yapılamadı.");
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  function pick(result: SearchResult) {
    setSelected(result);
    setText(result.synopsisTr ?? "");
    setSaved(null);
    setError(null);
  }

  async function save() {
    if (!selected) return;
    setBusy("save");
    setError(null);
    setSaved(null);
    try {
      const response = await fetch("/api/admin/catalog-synopsis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: selected.id, synopsisTr: text }),
      });
      const data = (await response.json().catch(() => ({}))) as { synopsisTr?: string | null; error?: string };
      if (!response.ok) {
        setError(ERROR_TEXT[data.error ?? ""] ?? "Kaydedilemedi.");
        return;
      }
      const nextTr = data.synopsisTr ?? null;
      setSelected({ ...selected, synopsisTr: nextTr });
      setResults((current) =>
        current ? current.map((item) => (item.id === selected.id ? { ...item, synopsisTr: nextTr } : item)) : current,
      );
      setSaved(nextTr ? "Türkçe özet kaydedildi." : "Türkçe özet temizlendi; İngilizce özet gösterilecek.");
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={search} className="flex gap-2">
        <label className="sr-only" htmlFor="synopsis-query">
          Anime başlığı
        </label>
        <input
          id="synopsis-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Anime başlığı yaz…"
          className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="submit"
          disabled={busy !== null}
          className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy === "search" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
          Ara
        </button>
      </form>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {results !== null && results.length === 0 ? (
        <p className="text-sm text-muted-foreground">Eşleşen kayıt yok.</p>
      ) : null}

      {results !== null && results.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => pick(item)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60",
                  selected?.id === item.id && "bg-accent-soft",
                )}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{item.displayTitle}</span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[0.62rem] font-bold",
                    item.synopsisTr
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {item.synopsisTr ? "TR var" : "TR yok"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {selected ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Languages className="size-4 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{selected.displayTitle}</span>
            {!selected.hasOriginal ? (
              <span className="shrink-0 text-[0.65rem] font-medium text-muted-foreground">İngilizce özet yok</span>
            ) : null}
          </div>
          <label className="sr-only" htmlFor="synopsis-text">
            Türkçe özet
          </label>
          <textarea
            id="synopsis-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={7}
            maxLength={5000}
            placeholder="Türkçe özeti buraya yaz… (boş bırakıp kaydedersen İngilizce özet gösterilir)"
            className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy !== null}
              className="press inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              Kaydet
            </button>
            <span className="text-xs tabular-nums text-muted-foreground">{text.length}/5000</span>
            {saved ? <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{saved}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
