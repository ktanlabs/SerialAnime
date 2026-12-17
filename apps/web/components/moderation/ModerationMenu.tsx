"use client";

import { useEffect, useState } from "react";
import { useIsClient } from "@/lib/core/use-is-client";
import { createPortal } from "react-dom";
import { Ban, MessageSquareOff, ShieldAlert, Trash2, TriangleAlert, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";

/** Varsayılan moderasyon süresi: 7 gün. (Olay işleyicisinde çağrılır.) */
function defaultSanctionExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60_000);
}

interface ModerationMenuProps {
  /** İçerik sahibinin kullanıcı adı (yaptırım için). */
  username?: string | null;
  /** Kaldırılabilir içerik. */
  contentType?: "post" | "comment";
  contentId?: string;
  onRemoved?: () => void;
  className?: string;
  compact?: boolean;
}

type ActionKind = "remove" | "warn" | "chat_ban" | "temp_ban" | "perma_ban";

const ACTION_LABELS: Record<ActionKind, string> = {
  remove: "İçeriği kaldır",
  warn: "Uyarı ver",
  chat_ban: "Sohbet banı ver",
  temp_ban: "Geçici yasakla (7 gün)",
  perma_ban: "Kalıcı yasakla",
};

/**
 * Panel dışı hızlı moderasyon menüsü. Yalnızca gerekli izne sahip kullanıcılara görünür;
 * tüm işlemler sunucuda yetki kontrolünden geçer.
 */
export function ModerationMenu({
  username,
  contentType,
  contentId,
  onRemoved,
  className,
  compact = false,
}: ModerationMenuProps) {
  const toast = useToast();
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<ActionKind | null>(null);
  const isClient = useIsClient();

  useEffect(() => {
    if (permissions !== null) return;
    void fetch("/api/me/permissions", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { permissions: [] }))
      .then((data: { permissions?: unknown }) => setPermissions(Array.isArray(data.permissions) ? (data.permissions as string[]) : []))
      .catch(() => setPermissions([]));
  }, [permissions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // İzinler gelene kadar hiçbir şey gösterme: düğme yalnızca yetkililere görünür.
  if (permissions === null) return null;

  const can = (permission: string) => permissions.includes(permission);
  const available: ActionKind[] = [];
  if (contentType && contentId && (can("content.remove") || can("community.moderate"))) available.push("remove");
  if (username) {
    if (can("users.warn")) available.push("warn");
    if (can("users.mute")) available.push("chat_ban");
    if (can("users.ban")) available.push("temp_ban", "perma_ban");
  }
  if (available.length === 0) return null;

  async function run(action: ActionKind) {
    const needsReason = action !== "remove";
    if (needsReason && reason.trim().length === 0) {
      toast.show({ tone: "danger", title: "Gerekçe gerekli", description: "İşlemi açıklayan kısa bir gerekçe yaz." });
      return;
    }
    setBusy(action);
    try {
      if (action === "remove") {
        const response = await fetch("/api/moderation/content", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: contentType, id: contentId, reason: reason.trim() }),
        });
        if (!response.ok) throw new Error();
        toast.show({ tone: "success", title: "İçerik kaldırıldı" });
        onRemoved?.();
        setOpen(false);
        setReason("");
        return;
      }
      if (!username) return;
      const expiresAt =
        action === "temp_ban" || action === "chat_ban" ? defaultSanctionExpiry().toISOString() : undefined;
      const type = action === "warn" ? "warn" : action === "chat_ban" ? "chat_ban" : action === "temp_ban" ? "temp_ban" : "perma_ban";
      const response = await fetch("/api/admin/sanctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.toLowerCase(),
          type,
          reason: reason.trim(),
          ...(expiresAt ? { expiresAt } : {}),
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "failed");
      }
      toast.show({ tone: "success", title: `${ACTION_LABELS[action]} uygulandı`, description: `@${username}` });
      setOpen(false);
      setReason("");
    } catch {
      toast.show({ tone: "danger", title: "İşlem tamamlanamadı", description: "Yetkini veya bağlantını kontrol et." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Moderasyon"
        title="Moderasyon"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-control text-muted-foreground hover:bg-muted hover:text-foreground",
          compact ? "size-8 justify-center" : "h-8 px-2 text-xs font-semibold",
          className,
        )}
      >
        <ShieldAlert className="size-4" aria-hidden="true" />
        {!compact ? "Moderasyon" : null}
      </button>
      {open && isClient
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Moderasyon işlemleri"
              className="fixed inset-0 z-[95] grid place-items-center bg-black/55 px-4 backdrop-blur-sm"
              onClick={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div className="w-full max-w-sm rounded-surface border border-border bg-card p-4 shadow-float">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold">Moderasyon işlemleri</h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Kapat"
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {username ? <p className="mt-1 text-xs text-muted-foreground">Hedef: @{username}</p> : null}
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={2}
                  placeholder="Gerekçe (kullanıcıya bildirilir)"
                  aria-label="Gerekçe"
                  className="mt-3 w-full rounded-control border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ring"
                />
                <div className="mt-3 flex flex-col gap-1.5">
                  {available.map((action) => {
                    const Icon =
                      action === "remove"
                        ? Trash2
                        : action === "warn"
                          ? TriangleAlert
                          : action === "chat_ban"
                            ? MessageSquareOff
                            : Ban;
                    return (
                      <button
                        key={action}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void run(action)}
                        className={cn(
                          "inline-flex h-10 items-center gap-2 rounded-control px-3 text-sm font-semibold disabled:opacity-50",
                          action === "remove" || action === "perma_ban"
                            ? "bg-destructive/10 text-destructive hover:bg-destructive/15"
                            : "bg-secondary hover:bg-muted",
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        {busy === action ? "İşleniyor…" : ACTION_LABELS[action]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
