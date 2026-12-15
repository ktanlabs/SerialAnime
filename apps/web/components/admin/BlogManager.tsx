"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FileText, Newspaper, Pencil, Plus, Send, Trash2 } from "lucide-react";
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
import { cn } from "@/lib/core/cn";

interface PostRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: string;
  updatedAt?: string;
}

const ERRORS: Record<string, string> = {
  invalid_title: "Başlık 3–120 karakter olmalı.",
  invalid_excerpt: "Özet en fazla 300 karakter olabilir.",
  invalid_body: "Metin boş olamaz (en fazla 20.000 karakter).",
  invalid_status: "Durum geçersiz.",
  forbidden: "Bu işlem için yetkin yok.",
  not_found: "Yazı bulunamadı.",
};

export function BlogManager() {
  const [posts, setPosts] = useState<PostRow[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fetchPosts = useCallback(async (): Promise<PostRow[]> => {
    const response = await fetch("/api/admin/blog", { cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as { posts?: PostRow[]; error?: string };
    if (!response.ok || !data.posts) throw new Error(data.error ?? "blog_load_failed");
    return data.posts;
  }, []);

  const load = useCallback(async () => {
    try {
      setPosts(await fetchPosts());
    } catch {
      setPosts([]);
      setMessage({ tone: "danger", text: "Yazılar yüklenemedi." });
    }
  }, [fetchPosts]);

  useEffect(() => {
    let alive = true;
    fetchPosts()
      .then((next) => {
        if (alive) setPosts(next);
      })
      .catch(() => {
        if (alive) {
          setPosts([]);
          setMessage({ tone: "danger", text: "Yazılar yüklenemedi." });
        }
      });
    return () => {
      alive = false;
    };
  }, [fetchPosts]);

  const stats = useMemo(() => {
    const rows = posts ?? [];
    return {
      total: rows.length,
      published: rows.filter((post) => post.status === "published").length,
      drafts: rows.filter((post) => post.status !== "published").length,
    };
  }, [posts]);

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  function reset() {
    setEditingId(null);
    setTitle("");
    setExcerpt("");
    setBody("");
  }

  function edit(post: PostRow) {
    setEditingId(post.id);
    setTitle(post.title);
    setExcerpt(post.excerpt);
    setBody(post.body);
    setMessage(null);
  }

  async function save(status?: "draft" | "published") {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(editingId ? `/api/admin/blog/${editingId}` : "/api/admin/blog", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, excerpt, body, ...(status ? { status } : {}) }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Yazı kaydedilemedi." });
        return;
      }

      if (!editingId && status === "published" && data.id) {
        const publish = await fetch(`/api/admin/blog/${data.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, excerpt, body, status: "published" }),
        });
        if (!publish.ok) {
          setMessage({ tone: "danger", text: "Taslak oluştu ama yayınlanamadı. Listeden yeniden yayınla." });
          await load();
          return;
        }
      }

      setMessage({ tone: "success", text: status === "published" ? "Yazı yayınlandı." : status === "draft" ? "Taslağa alındı." : "Yazı kaydedildi." });
      reset();
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(post: PostRow, status: "draft" | "published") {
    const response = await fetch(`/api/admin/blog/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: post.title, excerpt: post.excerpt, body: post.body, status }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Durum değiştirilemedi." });
      return;
    }
    await load();
  }

  async function remove(post: PostRow) {
    if (!window.confirm(`"${post.title}" yazısı kalıcı olarak silinsin mi?`)) return;
    const response = await fetch(`/api/admin/blog/${post.id}`, { method: "DELETE" });
    if (!response.ok) {
      setMessage({ tone: "danger", text: "Yazı silinemedi." });
      return;
    }
    if (editingId === post.id) reset();
    setMessage({ tone: "success", text: "Yazı silindi." });
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Toplam yazı", value: stats.total, tone: "text-primary" },
          { label: "Yayında", value: stats.published, tone: "text-emerald-600 dark:text-emerald-400" },
          { label: "Taslak", value: stats.drafts, tone: "text-amber-600 dark:text-amber-400" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-3.5">
            <p className="text-[0.68rem] font-semibold text-muted-foreground">{stat.label}</p>
            <p className={cn("mt-0.5 text-xl font-bold tabular-nums", stat.tone)}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:items-start">
        <AdminCard
          title={editingId ? "Yazıyı düzenle" : "Yeni yazı"}
          description="Gövdede ## başlık, - liste, > alıntı, **kalın**, *italik* ve [bağlantı](https://…) kullanabilirsin."
          icon={editingId ? Pencil : Plus}
          action={editingId ? <AdminBadge tone="warning">Düzenleniyor</AdminBadge> : <AdminBadge tone="primary">Yeni</AdminBadge>}
        >
          <div className="flex flex-col gap-3.5">
            <label className={adminLabelClass}>
              Başlık
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Yazı başlığı" className={cn(adminInputClass, "mt-1 font-normal")} />
            </label>
            <label className={adminLabelClass}>
              Kısa özet
              <input value={excerpt} onChange={(event) => setExcerpt(event.target.value)} maxLength={300} placeholder="Blog dizininde görünen tek cümle" className={cn(adminInputClass, "mt-1 font-normal")} />
            </label>
            <label className={adminLabelClass}>
              Metin
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={14}
                maxLength={20000}
                placeholder={"## Alt başlık\n\nMetin… **kalın**, *italik*, [bağlantı](https://ornek.com)\n\n- liste öğesi"}
                className={cn(adminTextareaClass, "mt-1 min-h-64 font-normal")}
              />
              <span className={adminHintClass}>{wordCount} kelime · yaklaşık {Math.max(1, Math.round(wordCount / 200))} dk okuma</span>
            </label>

            {message ? <AdminAlert tone={message.tone === "success" ? "success" : "danger"}>{message.text}</AdminAlert> : null}

            <div className="flex flex-wrap gap-2 border-t border-border/70 pt-4">
              <button type="button" disabled={busy || !title.trim() || !body.trim()} onClick={() => void save()} className={adminButtonClass("secondary")}>
                <FileText className="size-4" aria-hidden="true" />
                {editingId ? "Kaydet" : "Taslak kaydet"}
              </button>
              <button type="button" disabled={busy || !title.trim() || !body.trim()} onClick={() => void save("published")} className={adminButtonClass("primary")}>
                <Send className="size-4" aria-hidden="true" />
                Yayınla
              </button>
              {editingId ? (
                <button type="button" onClick={reset} className={adminButtonClass("ghost")}>Vazgeç</button>
              ) : null}
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Yazılar" description="Taslaklar dahil son yazılar" icon={Newspaper} padded={false} action={<AdminBadge>{stats.total}</AdminBadge>}>
          {posts === null ? (
            <div className="space-y-2 p-4 sm:p-5"><div className="skeleton h-16" /><div className="skeleton h-16" /><div className="skeleton h-16" /></div>
          ) : posts.length === 0 ? (
            <div className="p-4 sm:p-5"><AdminEmpty icon={Newspaper} title="Henüz yazı yok" description="Soldaki formdan ilk taslağı oluştur." /></div>
          ) : (
            <ul className="divide-y divide-border/70">
              {posts.map((post) => (
                <li key={post.id} className="flex flex-col gap-2 px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AdminBadge tone={post.status === "published" ? "success" : "warning"}>{post.status === "published" ? "Yayında" : "Taslak"}</AdminBadge>
                    {post.updatedAt ? <span className="text-[0.68rem] text-muted-foreground">{new Date(post.updatedAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}</span> : null}
                  </div>
                  <p className="text-sm font-bold leading-snug">{post.title}</p>
                  {post.excerpt ? <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{post.excerpt}</p> : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" onClick={() => edit(post)} className={adminButtonClass("secondary", "sm")}>
                      <Pencil className="size-3.5" aria-hidden="true" /> Düzenle
                    </button>
                    <button type="button" onClick={() => void setStatus(post, post.status === "published" ? "draft" : "published")} className={adminButtonClass("soft", "sm")}>
                      {post.status === "published" ? "Yayından kaldır" : "Yayınla"}
                    </button>
                    {post.status === "published" ? (
                      <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className={adminButtonClass("ghost", "sm")}>
                        <Eye className="size-3.5" aria-hidden="true" /> Görüntüle
                      </a>
                    ) : null}
                    <button type="button" onClick={() => void remove(post)} className={cn(adminButtonClass("danger", "sm"), "ml-auto")} aria-label="Yazıyı sil">
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
