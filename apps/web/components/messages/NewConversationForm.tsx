"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const ERRORS: Record<string, string> = {
  not_found: "Bu kullanıcı bulunamadı.",
  blocked: "Bu kullanıcıya mesaj gönderemezsin (engel ya da gizlilik ayarı).",
  age_restricted: "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  muted: "Hesabın susturulduğu için mesaj gönderemezsin.",
  feature_disabled: "Mesajlaşma şu an geçici olarak kapalı.",
  unauthorized: "Önce giriş yapmalısın.",
};

export function NewConversationForm({ initialUsername }: { initialUsername: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(initialUsername);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || username.trim() === "") return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; conversationId?: string };
      if (!response.ok || !data.conversationId) {
        setError((data.error && ERRORS[data.error]) || "Konuşma başlatılamadı. Tekrar dene.");
        return;
      }
      router.push(`/mesajlar/${data.conversationId}`);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label htmlFor="dm-username" className="text-sm font-semibold">
        Kullanıcı adı
      </label>
      <input
        id="dm-username"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        placeholder="@kullanici"
        className="h-12 w-full rounded-card border border-line bg-surface-2 px-3 text-base"
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className="h-12 rounded-full bg-accent font-semibold text-accent-fg disabled:opacity-50">
        {busy ? "Açılıyor…" : "Konuşmayı başlat"}
      </button>
    </form>
  );
}
