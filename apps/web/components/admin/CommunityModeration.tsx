"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, MessageSquare, MessagesSquare, Search, ShieldCheck } from "lucide-react";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  AdminEmpty,
  adminButtonClass,
  adminInputClass,
} from "@/components/admin/AdminUI";
import { cn } from "@/lib/core/cn";

export interface CommunityItem {
  id: string;
  type: "post" | "comment";
  body: string;
  authorUsername: string | null;
  authorId: string | null;
  createdAt: string;
  removed: boolean;
  context: string | null;
}

type TypeFilter = "all" | "post" | "comment";
type StatusFilter = "all" | "visible" | "removed";

const TYPE_TABS: Array<{ id: TypeFilter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "post", label: "Gönderiler" },
  { id: "comment", label: "Yorumlar" },
];

const STATUS_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "Tüm durumlar" },
  { id: "visible", label: "Yayında" },
  { id: "removed", label: "Kaldırılan" },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

export function CommunityModeration({
  initialItems,
  counts,
}: {
  initialItems: CommunityItem[];
  counts: { posts: number; comments: number; removedPosts: number; removedComments: number };
}) {
  const [type, setType] = useState<TypeFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<CommunityItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const load = useCallback(async (nextType: TypeFilter, nextStatus: StatusFilter, term: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: nextType, status: nextStatus, q: term });
      const response = await fetch(`/api/admin/community?${params.toString()}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { items?: CommunityItem[] };
      setItems(response.ok && data.items ? data.items : []);
    } catch {
      setItems([]);
      setMessage({ tone: "danger", text: "İçerik yüklenemedi." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(type, status, query.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [type, status, query, load]);

  async function moderate(item: CommunityItem) {
    setBusyId(item.id);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/community", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: item.type, id: item.id, action: item.removed ? "restore" : "remove" }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: data.error === "forbidden" ? "Bu işlem için yetkin yok." : "İşlem tamamlanamadı." });
        return;
      }
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, removed: !entry.removed } : entry)));
      setMessage({ tone: "success", text: item.removed ? "İçerik yeniden yayında." : "İçerik kaldırıldı." });
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Yayındaki gönderi", value: counts.posts, icon: MessagesSquare, tone: "text-sky-600 dark:text-sky-400" },
          { label: "Yayındaki yorum", value: counts.comments, icon: MessageSquare, tone: "text-violet-600 dark:text-violet-400" },
          { label: "Kaldırılan gönderi", value: counts.removedPosts, icon: EyeOff, tone: "text-amber-600 dark:text-amber-400" },
          { label: "Kaldırılan yorum", value: counts.removedComments, icon: EyeOff, tone: "text-destructive" },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
            <stat.icon className={cn("size-4 shrink-0", stat.tone)} aria-hidden="true" />
            <div>
              <p className="text-[0.68rem] font-semibold text-muted-foreground">{stat.label}</p>
              <p className="text-lg font-bold leading-tight tabular-nums">{stat.value.toLocaleString("tr-TR")}</p>
            </div>
          </div>
        ))}
      </div>

      <AdminCard title="İçerik havuzu" description="Gönderi ve yorumlarda ara; kaldırılan içerik silinmez, geri alınabilir." icon={ShieldCheck} padded={false}>
        <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Metin veya kullanıcı adı ara…"
              aria-label="İçerik ara"
              className={cn(adminInputClass, "pl-9")}
            />
            {loading ? <span className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Aranıyor" /> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {TYPE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setType(tab.id)}
                  aria-pressed={type === tab.id}
                  className={cn("h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold transition", type === tab.id ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground hover:text-foreground")}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatus(tab.id)}
                  aria-pressed={status === tab.id}
                  className={cn("h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold transition", status === tab.id ? "bg-foreground text-background" : "bg-secondary/60 text-muted-foreground hover:text-foreground")}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="ml-auto text-[0.7rem] text-muted-foreground">{items.length} kayıt</span>
          </div>
        </div>

        {message ? <div className="px-4 pt-4 sm:px-5"><AdminAlert tone={message.tone === "success" ? "success" : "danger"}>{message.text}</AdminAlert></div> : null}

        {items.length === 0 ? (
          <div className="p-4 sm:p-5">
            <AdminEmpty icon={MessagesSquare} title="Kayıt bulunamadı" description="Süzgeçleri değiştir veya arama terimini kısalt." />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {items.map((item) => (
              <li key={`${item.type}-${item.id}`} className={cn("flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-3 sm:px-5", item.removed && "bg-destructive/[0.025]")}>
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    item.type === "post" ? "bg-sky-500/10 text-sky-600 dark:text-sky-400" : "bg-violet-500/10 text-violet-600 dark:text-violet-400",
                  )}
                >
                  {item.type === "post" ? <MessagesSquare className="size-4" aria-hidden="true" /> : <MessageSquare className="size-4" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AdminBadge tone={item.type === "post" ? "sky" : "primary"}>{item.type === "post" ? "Gönderi" : "Yorum"}</AdminBadge>
                    <span className="text-xs font-semibold">@{item.authorUsername ?? "silinmiş"}</span>
                    <span className="text-[0.68rem] text-muted-foreground">{formatDate(item.createdAt)}</span>
                    {item.context ? <span className="text-[0.68rem] text-muted-foreground">· {item.context}</span> : null}
                    {item.removed ? <AdminBadge tone="danger">kaldırıldı</AdminBadge> : null}
                  </div>
                  <p className={cn("mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed", item.removed && "text-muted-foreground line-through decoration-destructive/40")}>
                    {item.body.trim() || "(boş gönderi)"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void moderate(item)}
                  disabled={busyId === item.id}
                  className={cn(adminButtonClass(item.removed ? "secondary" : "danger", "sm"), "self-start")}
                >
                  {item.removed ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
                  {item.removed ? "Geri al" : "Kaldır"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
