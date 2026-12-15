"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, ExternalLink, ImageOff, Pencil, Search, Trash2, X } from "lucide-react";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  AdminEmpty,
  adminButtonClass,
  adminHintClass,
  adminInputClass,
  adminLabelClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/core/cn";

export interface AnimeRow {
  id: number;
  anilistId: number;
  slug: string;
  displayTitle: string;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  synopsisTr: string | null;
  coverUrl: string | null;
  bannerUrl: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  seasonYear: number | null;
  genres: string[];
  isAdult: boolean;
  updatedAt: string;
}

type Filter = "all" | "missing-cover" | "no-synopsis" | "adult";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "missing-cover", label: "Kapak eksik" },
  { id: "no-synopsis", label: "Türkçe özet yok" },
  { id: "adult", label: "18+" },
];

interface Draft {
  displayTitle: string;
  titleRomaji: string;
  titleEnglish: string;
  titleNative: string;
  synopsisTr: string;
  coverUrl: string;
  bannerUrl: string;
  format: string;
  status: string;
  episodes: string;
  seasonYear: string;
  genres: string;
  isAdult: boolean;
}

function toDraft(row: AnimeRow): Draft {
  return {
    displayTitle: row.displayTitle,
    titleRomaji: row.titleRomaji ?? "",
    titleEnglish: row.titleEnglish ?? "",
    titleNative: row.titleNative ?? "",
    synopsisTr: row.synopsisTr ?? "",
    coverUrl: row.coverUrl ?? "",
    bannerUrl: row.bannerUrl ?? "",
    format: row.format ?? "",
    status: row.status ?? "",
    episodes: row.episodes === null ? "" : String(row.episodes),
    seasonYear: row.seasonYear === null ? "" : String(row.seasonYear),
    genres: row.genres.join(", "),
    isAdult: row.isAdult,
  };
}

export function CatalogTable({ initialItems }: { initialItems: AnimeRow[] }) {
  const [items, setItems] = useState<AnimeRow[]>(initialItems);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<AnimeRow | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const load = useCallback(async (term: string, nextFilter: Filter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q: term, filter: nextFilter });
      const response = await fetch(`/api/admin/anime?${params.toString()}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { items?: AnimeRow[] };
      setItems(response.ok && data.items ? data.items : []);
    } catch {
      setItems([]);
      setMessage({ tone: "danger", text: "Katalog yüklenemedi." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(query.trim(), filter);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query, filter, load]);

  function openEditor(row: AnimeRow) {
    setEditing(row);
    setDraft(toDraft(row));
    setMessage(null);
  }

  async function save() {
    if (!editing || !draft || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/anime/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayTitle: draft.displayTitle,
          titleRomaji: draft.titleRomaji,
          titleEnglish: draft.titleEnglish,
          titleNative: draft.titleNative,
          synopsisTr: draft.synopsisTr,
          coverUrl: draft.coverUrl,
          bannerUrl: draft.bannerUrl,
          format: draft.format,
          status: draft.status,
          episodes: draft.episodes,
          seasonYear: draft.seasonYear,
          genres: draft.genres,
          isAdult: draft.isAdult,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: data.error === "invalid_body" ? "Alanlardan biri geçersiz. Uzunluk ve sayı sınırlarını kontrol et." : "Kayıt güncellenemedi." });
        return;
      }
      setMessage({ tone: "success", text: "Katalog kaydı güncellendi." });
      setEditing(null);
      setDraft(null);
      await load(query.trim(), filter);
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: AnimeRow) {
    if (!window.confirm(`"${row.displayTitle}" katalogdan silinsin mi? Bölümler, yorumlar ve listelerdeki bağlantılar da silinir. Bu işlem geri alınamaz.`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/anime/${row.id}`, { method: "DELETE" });
      if (!response.ok) {
        setMessage({ tone: "danger", text: "Kayıt silinemedi." });
        return;
      }
      setMessage({ tone: "success", text: "Kayıt silindi." });
      if (editing?.id === row.id) {
        setEditing(null);
        setDraft(null);
      }
      await load(query.trim(), filter);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <AdminCard
        title="Katalog kayıtları"
        description="Kapak, başlık, Türkçe özet ve yayın bilgilerini doğrudan düzenle."
        icon={BookOpen}
        padded={false}
        action={<AdminBadge tone="primary">{items.length} kayıt</AdminBadge>}
      >
        <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Başlık, slug veya kimlik ara…"
              aria-label="Katalogda ara"
              className={cn(adminInputClass, "pl-9")}
            />
            {loading ? <span className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Aranıyor" /> : null}
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={filter === item.id}
                className={cn("h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold transition", filter === item.id ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground hover:text-foreground")}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {message ? <div className="px-4 pt-4 sm:px-5"><AdminAlert tone={message.tone === "success" ? "success" : "danger"}>{message.text}</AdminAlert></div> : null}

        {items.length === 0 ? (
          <div className="p-4 sm:p-5">
            <AdminEmpty icon={BookOpen} title="Kayıt bulunamadı" description="Arama terimini kısalt veya süzgeci değiştir." />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {items.map((row) => (
              <li key={row.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="relative grid h-16 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary">
                  {row.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <ImageOff className="size-4 text-muted-foreground" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold">{row.displayTitle}</span>
                    {row.isAdult ? <AdminBadge tone="danger">18+</AdminBadge> : null}
                    {!row.coverUrl ? <AdminBadge tone="warning">kapak yok</AdminBadge> : null}
                    {!row.synopsisTr ? <AdminBadge>TR özet yok</AdminBadge> : null}
                  </div>
                  <p className="mt-0.5 truncate text-[0.7rem] text-muted-foreground">
                    #{row.id} · AniList {row.anilistId} · {row.format ?? "format yok"} · {row.status ?? "durum yok"}
                    {row.episodes ? ` · ${row.episodes} bölüm` : ""}
                    {row.seasonYear ? ` · ${row.seasonYear}` : ""}
                  </p>
                  {row.genres.length > 0 ? (
                    <p className="mt-0.5 truncate text-[0.68rem] text-muted-foreground/80">{row.genres.slice(0, 5).join(" · ")}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <a href={`/anime/${row.slug}`} target="_blank" rel="noreferrer" className={adminButtonClass("ghost", "sm")} aria-label="Sayfayı aç">
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                  <button type="button" onClick={() => openEditor(row)} className={adminButtonClass("secondary", "sm")}>
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Düzenle
                  </button>
                  <button type="button" onClick={() => void remove(row)} disabled={busy} className={adminButtonClass("danger", "sm")} aria-label="Kaydı sil">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      {editing && draft ? (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Düzenleyiciyi kapat" className="animate-fade-in absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditing(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${editing.displayTitle} kaydını düzenle`}
            className="animate-sheet-in absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-float sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:max-h-[88dvh] sm:w-[42rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          >
            <header className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><BookOpen className="size-4" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{editing.displayTitle}</p>
                <p className="text-[0.68rem] text-muted-foreground">#{editing.id} · {editing.slug}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Kapat">
                <X className="size-4" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className={cn(adminLabelClass, "sm:col-span-2")}>
                  Görünen başlık
                  <input value={draft.displayTitle} onChange={(event) => setDraft({ ...draft, displayTitle: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Romaji
                  <input value={draft.titleRomaji} onChange={(event) => setDraft({ ...draft, titleRomaji: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  İngilizce
                  <input value={draft.titleEnglish} onChange={(event) => setDraft({ ...draft, titleEnglish: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Özgün başlık
                  <input value={draft.titleNative} onChange={(event) => setDraft({ ...draft, titleNative: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Tür
                  <input value={draft.format} onChange={(event) => setDraft({ ...draft, format: event.target.value })} placeholder="TV, Movie…" className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Yayın durumu
                  <input value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} placeholder="FINISHED, RELEASING…" className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Bölüm sayısı
                  <input type="number" min={0} value={draft.episodes} onChange={(event) => setDraft({ ...draft, episodes: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={adminLabelClass}>
                  Sezon yılı
                  <input type="number" min={1900} max={2200} value={draft.seasonYear} onChange={(event) => setDraft({ ...draft, seasonYear: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={cn(adminLabelClass, "sm:col-span-2")}>
                  Türler (virgülle)
                  <input value={draft.genres} onChange={(event) => setDraft({ ...draft, genres: event.target.value })} className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={cn(adminLabelClass, "sm:col-span-2")}>
                  Kapak adresi
                  <input value={draft.coverUrl} onChange={(event) => setDraft({ ...draft, coverUrl: event.target.value })} placeholder="https://…" className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={cn(adminLabelClass, "sm:col-span-2")}>
                  Banner adresi
                  <input value={draft.bannerUrl} onChange={(event) => setDraft({ ...draft, bannerUrl: event.target.value })} placeholder="https://…" className={cn(adminInputClass, "mt-1 font-normal")} />
                </label>
                <label className={cn(adminLabelClass, "sm:col-span-2")}>
                  Türkçe özet
                  <textarea value={draft.synopsisTr} onChange={(event) => setDraft({ ...draft, synopsisTr: event.target.value })} rows={5} maxLength={6000} className={cn(adminTextareaClass, "mt-1 font-normal")} />
                  <span className={adminHintClass}>{draft.synopsisTr.length}/6000 · Doluysa sitede bu metin gösterilir.</span>
                </label>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 p-3 sm:col-span-2">
                  <div>
                    <p className="text-sm font-bold">18+ içerik</p>
                    <p className={adminHintClass}>İşaretliyse yalnızca yaş kapısını geçen kullanıcılar görür.</p>
                  </div>
                  <Switch checked={draft.isAdult} onChange={(next) => setDraft({ ...draft, isAdult: next })} label="18+ içerik" />
                </div>
              </div>
              {message ? <AdminAlert tone={message.tone === "success" ? "success" : "danger"} className="mt-3">{message.text}</AdminAlert> : null}
            </div>
            <footer className="flex flex-wrap items-center gap-2 border-t border-border bg-secondary/25 px-4 py-3">
              <button type="button" onClick={() => void save()} disabled={busy || !draft.displayTitle.trim()} className={adminButtonClass("primary")}>
                {busy ? "Kaydediliyor…" : "Kaydet"}
              </button>
              <button type="button" onClick={() => setEditing(null)} className={adminButtonClass("secondary")}>Vazgeç</button>
              <button type="button" onClick={() => void remove(editing)} disabled={busy} className={cn(adminButtonClass("danger"), "ml-auto")}>
                <Trash2 className="size-4" aria-hidden="true" /> Sil
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
