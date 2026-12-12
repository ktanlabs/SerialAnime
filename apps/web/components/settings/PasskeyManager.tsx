"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { KeyRound } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface PasskeyRow {
  id: string;
  name: string;
  createdAt: string | null;
}

function subscribePasskeySupport() {
  return () => undefined;
}

function hasPasskeySupport() {
  return typeof window !== "undefined" && "PublicKeyCredential" in window;
}

/** Geçiş anahtarları (parmak izi / yüz tanıma / cihaz PIN'i): ekle, listele, sil. Şifresiz ve oltalamaya dayanıklı giriş sağlar. */
export function PasskeyManager() {
  const [passkeys, setPasskeys] = useState<PasskeyRow[] | null>(null);
  // Sunucuda çoğu tarayıcıyı varsay: desteklemeyen tarayıcı hidrasyondan sonra uyarıya döner.
  const supported = useSyncExternalStore(subscribePasskeySupport, hasPasskeySupport, () => true);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fetchPasskeys = useCallback(async (): Promise<PasskeyRow[]> => {
    const result = await authClient.passkey.listUserPasskeys();
    if (result.error || !result.data) throw new Error();
    return (result.data as unknown as Record<string, unknown>[]).map((item) => ({
      id: String(item.id),
      name: typeof item.name === "string" && item.name !== "" ? item.name : "Geçiş anahtarı",
      createdAt: item.createdAt ? new Date(String(item.createdAt)).toISOString() : null,
    }));
  }, []);

  const load = useCallback(async () => {
    try {
      setPasskeys(await fetchPasskeys());
    } catch {
      setPasskeys([]);
    }
  }, [fetchPasskeys]);

  useEffect(() => {
    let alive = true;
    fetchPasskeys()
      .then((rows) => {
        if (alive) setPasskeys(rows);
      })
      .catch(() => {
        if (alive) setPasskeys([]);
      });
    return () => {
      alive = false;
    };
  }, [fetchPasskeys]);

  async function add() {
    setBusy("add");
    setMessage(null);
    try {
      const result = await authClient.passkey.addPasskey({ name: name.trim() || undefined });
      if (result?.error) throw new Error();
      setName("");
      setMessage({ tone: "success", text: "Geçiş anahtarı eklendi. Artık girişte “Geçiş anahtarıyla giriş yap”ı kullanabilirsin." });
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Geçiş anahtarı eklenemedi. Cihazın desteklediğinden ve işlemi onayladığından emin ol." });
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    setMessage(null);
    try {
      const result = await authClient.passkey.deletePasskey({ id });
      if (result.error) throw new Error();
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Silinemedi. Tekrar dene." });
    } finally {
      setBusy(null);
    }
  }

  if (!supported) {
    return <p className="text-sm text-muted-foreground">Bu tarayıcı geçiş anahtarlarını desteklemiyor.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Parmak izin, yüz tanıma veya cihaz PIN&apos;inle şifresiz giriş yap. Özel anahtar cihazından çıkmaz.</p>

      {passkeys && passkeys.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {passkeys.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-card bg-muted p-3">
              <KeyRound className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                {item.createdAt ? <p className="text-xs text-muted-foreground">Eklendi: {new Date(item.createdAt).toLocaleDateString("tr-TR")}</p> : null}
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void remove(item.id)}
                className="h-11 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold disabled:opacity-50"
              >
                {busy === item.id ? "…" : "Sil"}
              </button>
            </li>
          ))}
        </ul>
      ) : passkeys !== null ? (
        <p className="text-sm text-muted-foreground">Henüz geçiş anahtarın yok.</p>
      ) : null}

      <div className="flex gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ad (ör. Telefonum)"
          aria-label="Geçiş anahtarı adı"
          maxLength={40}
          className="h-11 min-w-0 flex-1 rounded-card border border-border bg-muted px-3 text-base"
        />
        <button type="button" disabled={busy !== null} onClick={() => void add()} className={cn(buttonVariants({ size: "default" }), "shrink-0 text-sm disabled:opacity-50")}>
          {busy === "add" ? "…" : "Ekle"}
        </button>
      </div>

      {message ? (
        <p role={message.tone === "danger" ? "alert" : "status"} className={`text-sm ${message.tone === "danger" ? "text-destructive" : "text-success"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
