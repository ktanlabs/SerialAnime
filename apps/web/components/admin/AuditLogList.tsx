"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileClock, RefreshCw, Search } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import { AdminAlert, AdminBadge, AdminCard, AdminEmpty, adminButtonClass, adminInputClass } from "@/components/admin/AdminUI";
import { useIsClient } from "@/lib/core/use-is-client";
import { cn } from "@/lib/core/cn";

interface Entry {
  id: number;
  actorUsername: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: string | null;
  createdAt: string;
}

function actionTone(action: string): "danger" | "warning" | "success" | "primary" | "neutral" {
  if (action.includes("delete") || action.includes("ban") || action.includes("remove") || action.includes("revoke")) return "danger";
  if (action.includes("update") || action.includes("set") || action.includes("grant")) return "warning";
  if (action.includes("create") || action.includes("publish") || action.includes("assign")) return "success";
  if (action.includes("resolve") || action.includes("review")) return "primary";
  return "neutral";
}

export function AuditLogList() {
  const isClient = useIsClient();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/audit-log", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { entries: Entry[] };
      setEntries(data.entries);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/audit-log", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ entries: Entry[] }>) : Promise.reject()))
      .then((data) => {
        if (alive) setEntries(data.entries);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const actions = useMemo(() => {
    const set = new Set((entries ?? []).map((entry) => entry.action));
    return [...set].sort();
  }, [entries]);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("tr-TR");
    return (entries ?? []).filter((entry) => {
      if (action !== "all" && entry.action !== action) return false;
      if (!term) return true;
      return (
        (entry.actorUsername ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
        entry.action.toLocaleLowerCase("tr-TR").includes(term) ||
        (entry.targetType ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
        (entry.targetId ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
        (entry.metadata ?? "").toLocaleLowerCase("tr-TR").includes(term)
      );
    });
  }, [entries, query, action]);

  function exportJson() {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `denetim-gunlugu-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (error) return <AdminAlert tone="danger">Denetim günlüğü yüklenemedi.</AdminAlert>;
  if (entries === null) return <div className="space-y-2"><div className="skeleton h-14" /><div className="skeleton h-14" /><div className="skeleton h-14" /></div>;

  return (
    <div className="flex flex-col gap-4">
      <AdminCard
        title="İşlem kayıtları"
        description="Yalnızca eklenir; hiçbir kayıt güncellenemez veya silinemez."
        icon={FileClock}
        padded={false}
        action={
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => void load()} className={adminButtonClass("ghost", "sm")} aria-label="Yenile">
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
            </button>
            <button type="button" onClick={exportJson} className={adminButtonClass("secondary", "sm")}>
              <Download className="size-3.5" aria-hidden="true" /> JSON
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2.5 border-b border-border/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Eylem, kullanıcı, hedef veya meta ara…"
              aria-label="Günlükte ara"
              className={cn(adminInputClass, "pl-9")}
            />
          </div>
          <select value={action} onChange={(event) => setAction(event.target.value)} aria-label="Eylem süzgeci" className={cn(adminInputClass, "sm:w-56")}>
            <option value="all">Tüm eylemler</option>
            {actions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <AdminBadge tone="primary">{filtered.length} kayıt</AdminBadge>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4 sm:p-5"><AdminEmpty icon={FileClock} title="Kayıt bulunamadı" description="Arama terimini veya eylem süzgecini değiştir." /></div>
        ) : (
          <ul className="divide-y divide-border/70">
            {filtered.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                  <FileClock className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold">@{entry.actorUsername ?? "?"}</span>
                    <AdminBadge tone={actionTone(entry.action)}>{entry.action}</AdminBadge>
                    {entry.targetType ? (
                      <span className="text-[0.68rem] text-muted-foreground">{entry.targetType}{entry.targetId ? `#${entry.targetId}` : ""}</span>
                    ) : null}
                    <span className="ml-auto shrink-0 text-[0.65rem] text-muted-foreground">{isClient ? relativeTimeTr(entry.createdAt) : ""}</span>
                  </div>
                  {entry.metadata ? (
                    <p className="mt-1 break-all rounded-lg bg-secondary/40 px-2 py-1 font-mono text-[0.65rem] leading-relaxed text-muted-foreground">{entry.metadata}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
