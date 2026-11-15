"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Coins, Gift, Loader2 } from "lucide-react";
import { MARKET_ITEMS, MARKET_RARITY_LABELS, formatXp } from "@serialanime/shared";

const ERRORS: Record<string, string> = {
  user_not_found: "Bu kullanıcı adıyla kimse bulunamadı.",
  item_not_found: "Seçilen öğe katalogda yok.",
  already_owned: "Kullanıcı bu öğeye zaten sahip.",
  invalid_amount: "Sakura miktarı 1 ile 5000 arasında bir tam sayı olmalı.",
  forbidden: "Bu işlem için ekonomi yönetimi iznin yok.",
  unauthorized: "Oturumun sona ermiş. Yeniden giriş yap.",
};

/** Ekonomi yönetimi: kozmetik hediye etme ve Sakura yükleme (her işlem denetim günlüğüne yazılır). */
export function EconomyGrantForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"item" | "credits">("item");
  const [username, setUsername] = useState("");
  const [itemId, setItemId] = useState(MARKET_ITEMS[0]?.id ?? "");
  const [amount, setAmount] = useState("100");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/economy/grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "item"
            ? { type: "item", username: username.trim(), itemId }
            : { type: "credits", username: username.trim(), amount: Number(amount), note },
        ),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: ERRORS[data.error ?? ""] ?? "İşlem tamamlanamadı." });
        return;
      }
      const itemTitle = MARKET_ITEMS.find((item) => item.id === itemId)?.title;
      setMessage({
        tone: "success",
        text:
          mode === "item"
            ? `${username.trim()} kullanıcısına “${itemTitle}” hediye edildi.`
            : `${username.trim()} kullanıcısına ${formatXp(Number(amount))} Sakura yüklendi.`,
      });
      setUsername("");
      setNote("");
      router.refresh();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex gap-1.5" role="tablist" aria-label="İşlem türü">
        {(
          [
            { id: "item", label: "Kozmetik hediye et", icon: Gift },
            { id: "credits", label: "Sakura yükle", icon: Coins },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => {
              setMode(tab.id);
              setMessage(null);
            }}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors ${
              mode === tab.id ? "bg-accent text-accent-fg" : "border border-line bg-surface text-muted-foreground hover:text-fg"
            }`}
          >
            <tab.icon className="size-4" aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Kullanıcı adı</span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            minLength={2}
            maxLength={32}
            placeholder="ornek_kullanici"
            className="h-11 rounded-[var(--radius-field)] border border-line bg-surface px-3 outline-none focus:border-accent"
          />
        </label>

        {mode === "item" ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Kozmetik</span>
            <select
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
              className="h-11 rounded-[var(--radius-field)] border border-line bg-surface px-3 outline-none focus:border-accent"
            >
              {MARKET_ITEMS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} · {MARKET_RARITY_LABELS[item.rarity]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">Miktar</span>
              <input
                type="number"
                min={1}
                max={5000}
                step={1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                className="h-11 rounded-[var(--radius-field)] border border-line bg-surface px-3 tabular-nums outline-none focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">Not (isteğe bağlı)</span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value.slice(0, 160))}
                placeholder="Destek telafisi"
                className="h-11 rounded-[var(--radius-field)] border border-line bg-surface px-3 outline-none focus:border-accent"
              />
            </label>
          </div>
        )}
      </div>

      {message ? (
        <p
          role={message.tone === "danger" ? "alert" : "status"}
          className={message.tone === "danger" ? "text-sm text-danger" : "text-sm text-success"}
        >
          {message.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || username.trim().length < 2}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {mode === "item" ? "Hediye et" : "Yükle"}
        </button>
        <p className="text-xs text-muted-foreground">
          Her işlem denetim günlüğüne yazılır; ücretsiz öğeler satın alma geçmişinde 0 Sakura olarak görünür.
        </p>
      </div>
    </form>
  );
}
