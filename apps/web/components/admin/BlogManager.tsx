"use client";

import { useCallback, useEffect, useState } from "react";

interface PostRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: string;
}

const ERRORS: Record<string, string> = {
  invalid_title: "Başlık 3–120 karakter olmalı.",
  invalid_excerpt: "Özet en fazla 300 karakter olabilir.",
  invalid_body: "Metin boş olamaz (en fazla 20.000 karakter).",
  invalid_status: "Durum geçersiz.",
  forbidden: "Bu işlem için yetkin yok.",
  not_found: "Yazı bulunamadı.",
};
const GENERIC_ERROR = "İşlem yapılamadı. Tekrar dene.";
const field = "h-11 w-full rounded-card border border-line bg-surface-2 px-3 text-base";

/** Blog yazısı yazma/düzenleme/yayınlama. Gövde: ## başlık, - liste, > alıntı, **kalın**, *italik*, [metin](https://adres). */
export function BlogManager() {
  const [posts, setPosts] = useState<PostRow[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fail = (code?: string) => setMessage({ tone: "danger", text: (code && ERRORS[code]) || GENERIC_ERROR });

  const fetchPosts = useCallback(async (): Promise<PostRow[]> => {
    const response = await fetch("/api/admin/blog");
    const data = (await response.json().catch(() => ({}))) as { posts?: PostRow[]; error?: string };
    if (!response.ok || !data.posts) throw new Error(data.error ?? "blog_load_failed");
    return data.posts;
  }, []);

  const load = useCallback(async () => {
    try {
      setPosts(await fetchPosts());
    } catch (error) {
      fail(error instanceof Error ? error.message : undefined);
    }
  }, [fetchPosts]);

  useEffect(() => {
    let alive = true;
    fetchPosts()
      .then((next) => {
        if (alive) setPosts(next);
      })
      .catch((error: unknown) => {
        if (alive) fail(error instanceof Error ? error.message : undefined);
      });
    return () => {
      alive = false;
    };
  }, [fetchPosts]);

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
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(editingId ? `/api/admin/blog/${editingId}` : "/api/admin/blog", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, excerpt, body, ...(status ? { status } : {}) }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!response.ok) return fail(data.error);

      // Yeni yazı oluşturulduysa ve hemen yayınlanmak isteniyorsa ikinci adım: yayınla.
      if (!editingId && status === "published" && data.id) {
        const publish = await fetch(`/api/admin/blog/${data.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, excerpt, body, status: "published" }),
        });
        if (!publish.ok) return fail();
      }
      setMessage({ tone: "success", text: status === "published" ? "Yayınlandı." : status === "draft" ? "Taslağa alındı." : "Kaydedildi." });
      reset();
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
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
    if (!response.ok) return fail(data.error);
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
        <p className="text-sm font-semibold">{editingId ? "Yazıyı düzenle" : "Yeni yazı"}</p>
        <input className={field} placeholder="Başlık" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Başlık" />
        <input className={field} placeholder="Kısa özet (isteğe bağlı)" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} aria-label="Özet" />
        <textarea
          className="min-h-48 w-full rounded-card border border-line bg-surface-2 px-3 py-2 text-base"
          placeholder={"## Alt başlık\n\nMetin… **kalın**, *italik*, [bağlantı](https://ornek.com)\n\n- liste öğesi"}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Metin"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void save()} className="h-11 rounded-full bg-surface-2 px-5 text-sm font-semibold disabled:opacity-50">
            {editingId ? "Kaydet" : "Taslak kaydet"}
          </button>
          <button type="button" disabled={busy} onClick={() => void save("published")} className="h-11 rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg disabled:opacity-50">
            Yayınla
          </button>
          {editingId ? (
            <button type="button" onClick={reset} className="h-11 rounded-full bg-surface-2 px-5 text-sm font-semibold">
              Vazgeç
            </button>
          ) : null}
        </div>
        {message ? (
          <p role={message.tone === "danger" ? "alert" : "status"} className={`text-sm ${message.tone === "danger" ? "text-danger" : "text-success"}`}>
            {message.text}
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-2">
        {(posts ?? []).map((post) => (
          <li key={post.id} className="flex flex-col gap-1 rounded-card bg-surface-2 p-3 text-sm">
            <p className="font-semibold">
              {post.title} <span className="font-normal text-muted-foreground">· {post.status === "published" ? "yayında" : "taslak"}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => edit(post)} className="h-10 rounded-full bg-surface px-4 text-sm font-semibold">
                Düzenle
              </button>
              <button
                type="button"
                onClick={() => void setStatus(post, post.status === "published" ? "draft" : "published")}
                className="h-10 rounded-full bg-surface px-4 text-sm font-semibold"
              >
                {post.status === "published" ? "Yayından kaldır" : "Yayınla"}
              </button>
              {post.status === "published" ? (
                <a href={`/blog/${post.slug}`} className="flex h-10 items-center rounded-full bg-surface px-4 text-sm font-semibold">
                  Görüntüle
                </a>
              ) : null}
            </div>
          </li>
        ))}
        {posts !== null && posts.length === 0 ? <li className="text-sm text-muted-foreground">Henüz yazı yok.</li> : null}
      </ul>
    </div>
  );
}
