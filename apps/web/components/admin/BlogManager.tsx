"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Callout, Panel } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";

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

const FIELD =
  "h-12 w-full rounded-lg bg-muted/50 px-3.5 text-base text-foreground outline-none ring-1 ring-foreground/10 transition-shadow placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring";
const BUTTON_PRIMARY =
  "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg";
const BUTTON_SECONDARY =
  "inline-flex h-11 items-center justify-center rounded-lg bg-muted/50 px-4 text-sm font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-muted disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring";
const BUTTON_SMALL =
  "inline-flex h-9 items-center justify-center rounded-lg bg-muted/50 px-3 text-sm font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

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
      <Panel className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold tracking-[-0.01em]">{editingId ? "Yazıyı düzenle" : "Yeni yazı"}</p>
          {editingId ? <Badge tone="accent">Düzenleniyor</Badge> : <Badge>Yeni</Badge>}
        </div>

        <input
          className={FIELD}
          placeholder="Başlık"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Başlık"
        />
        <input
          className={FIELD}
          placeholder="Kısa özet (isteğe bağlı)"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          aria-label="Özet"
        />
        <textarea
          className={cn(FIELD, "h-auto min-h-48 resize-y py-3 leading-relaxed")}
          placeholder={"## Alt başlık\n\nMetin… **kalın**, *italik*, [bağlantı](https://ornek.com)\n\n- liste öğesi"}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Metin"
        />

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void save()} className={BUTTON_SECONDARY}>
            {editingId ? "Kaydet" : "Taslak kaydet"}
          </button>
          <button type="button" disabled={busy} onClick={() => void save("published")} className={BUTTON_PRIMARY}>
            Yayınla
          </button>
          {editingId ? (
            <button type="button" onClick={reset} className={BUTTON_SECONDARY}>
              Vazgeç
            </button>
          ) : null}
        </div>

        {message ? (
          <Callout tone={message.tone} className="text-sm">
            {message.text}
          </Callout>
        ) : null}
      </Panel>

      <section aria-label="Yazılar" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-sm font-semibold">Yazılar</h2>
          <p className="text-xs text-muted-foreground">{posts ? `${posts.length} yazı` : "Yükleniyor…"}</p>
        </div>

        {posts !== null && posts.length === 0 ? (
          <p className="rounded-xl bg-muted/25 px-4 py-5 text-sm text-muted-foreground ring-1 ring-foreground/8">
            Henüz yazı yok. Yukarıdaki formdan ilk taslağı oluştur.
          </p>
        ) : (
          <ul className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
            {(posts ?? []).map((post) => (
              <li key={post.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{post.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {post.status === "published" ? "Yayında" : "Taslak"}
                    {post.excerpt ? ` · ${post.excerpt}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <button type="button" onClick={() => edit(post)} className={BUTTON_SMALL}>
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => void setStatus(post, post.status === "published" ? "draft" : "published")}
                    className={BUTTON_SMALL}
                  >
                    {post.status === "published" ? "Yayından kaldır" : "Yayınla"}
                  </button>
                  {post.status === "published" ? (
                    <a href={`/blog/${post.slug}`} className={BUTTON_SMALL}>
                      Görüntüle
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
