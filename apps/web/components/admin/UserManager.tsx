"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  CircleSlash,
  Gavel,
  KeyRound,
  Mail,
  Search,
  ShieldAlert,
  Snowflake,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { SANCTION_LABELS, type SanctionType } from "@serialanime/shared";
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

export interface AdminUserItem {
  id: string;
  username: string | null;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  frozenAt: string | null;
  createdAt: string;
  roles: Array<{ id: string; name: string }>;
  activeSanctions: number;
}

interface SanctionItem {
  id: number;
  type: string;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  issuedByUsername: string | null;
  active: boolean;
}

type Filter = "all" | "staff" | "sanctioned" | "frozen" | "unverified";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "staff", label: "Ekip" },
  { id: "sanctioned", label: "Yaptırımlı" },
  { id: "frozen", label: "Dondurulmuş" },
  { id: "unverified", label: "Doğrulanmamış" },
];

const ERRORS: Record<string, string> = {
  forbidden: "Bu işlem için yetkin yok.",
  not_found: "Kullanıcı bulunamadı.",
  expires_at_required: "Geçici yasaklama için bitiş tarihi gerekli.",
  invalid_expires_at: "Bitiş tarihi gelecekte olmalı.",
  invalid_body: "Form eksik ya da geçersiz.",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

function initials(user: AdminUserItem): string {
  const source = user.username ?? user.name;
  return source.slice(0, 2).toLocaleUpperCase("tr-TR");
}

export function UserManager({
  initialUsers,
  canManage,
  canRoles,
  canSanction,
  allowedSanctionTypes,
}: {
  initialUsers: AdminUserItem[];
  canManage: boolean;
  canRoles: boolean;
  canSanction: boolean;
  allowedSanctionTypes: SanctionType[];
}) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminUserItem | null>(null);

  const [sanctions, setSanctions] = useState<SanctionItem[] | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const [sanctionType, setSanctionType] = useState<SanctionType>(allowedSanctionTypes[0] ?? "warn");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const loadUsers = useCallback(async (term: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users?q=${encodeURIComponent(term)}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { users?: AdminUserItem[]; error?: string };
      if (!response.ok || !data.users) {
        setError("Kullanıcılar yüklenemedi.");
        return;
      }
      setUsers(data.users);
    } catch {
      setError("Bağlantı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers(query.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query, loadUsers]);

  const filtered = useMemo(() => {
    return users.filter((user) => {
      if (filter === "staff") return user.roles.length > 0;
      if (filter === "sanctioned") return user.activeSanctions > 0;
      if (filter === "frozen") return user.frozenAt !== null;
      if (filter === "unverified") return !user.emailVerified;
      return true;
    });
  }, [users, filter]);

  const loadSanctions = useCallback(async (userId: string) => {
    if (!canManage) return;
    try {
      const response = await fetch(`/api/admin/users/${userId}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { sanctions?: SanctionItem[] };
      setSanctions(response.ok && data.sanctions ? data.sanctions : []);
    } catch {
      setSanctions([]);
    }
  }, [canManage]);

  function openUser(user: AdminUserItem) {
    setSelected(user);
    setSanctions(null);
    setNotice(null);
    setReason("");
    setExpiresAt("");
    setSanctionType(allowedSanctionTypes[0] ?? "warn");
    void loadSanctions(user.id);
  }

  async function accountAction(action: "verify_email" | "freeze" | "unfreeze") {
    if (!selected || detailBusy) return;
    setDetailBusy(true);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/users/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNotice({ tone: "danger", text: (data.error && ERRORS[data.error]) || "İşlem tamamlanamadı." });
        return;
      }
      setNotice({
        tone: "success",
        text: action === "verify_email" ? "E-posta doğrulandı." : action === "freeze" ? "Hesap donduruldu." : "Hesap yeniden açıldı.",
      });
      await loadUsers(query.trim());
      setSelected((current) =>
        current
          ? {
              ...current,
              emailVerified: action === "verify_email" ? true : current.emailVerified,
              frozenAt: action === "freeze" ? new Date().toISOString() : action === "unfreeze" ? null : current.frozenAt,
            }
          : current,
      );
    } finally {
      setDetailBusy(false);
    }
  }

  async function revokeSanction(sanctionId: number) {
    if (!selected || detailBusy) return;
    setDetailBusy(true);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/users/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_sanction", sanctionId }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNotice({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Yaptırım kaldırılamadı." });
        return;
      }
      setNotice({ tone: "success", text: "Yaptırım kaldırıldı." });
      await Promise.all([loadSanctions(selected.id), loadUsers(query.trim())]);
    } finally {
      setDetailBusy(false);
    }
  }

  async function issueSanction() {
    if (!selected || detailBusy || !reason.trim()) return;
    setDetailBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/sanctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: selected.username ?? selected.name,
          type: sanctionType,
          reason: reason.trim(),
          ...(sanctionType === "temp_ban" && expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNotice({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Yaptırım uygulanamadı." });
        return;
      }
      setNotice({ tone: "success", text: `${SANCTION_LABELS[sanctionType]} uygulandı.` });
      setReason("");
      setExpiresAt("");
      await Promise.all([loadSanctions(selected.id), loadUsers(query.trim())]);
    } finally {
      setDetailBusy(false);
    }
  }

  const activeSanctionCount = users.filter((user) => user.activeSanctions > 0).length;
  const staffCount = users.filter((user) => user.roles.length > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Listelenen", value: users.length, icon: Users, tone: "text-primary" },
          { label: "Ekip üyesi", value: staffCount, icon: KeyRound, tone: "text-sky-600 dark:text-sky-400" },
          { label: "Yaptırımlı", value: activeSanctionCount, icon: Gavel, tone: "text-amber-600 dark:text-amber-400" },
          { label: "Dondurulmuş", value: users.filter((user) => user.frozenAt).length, icon: Snowflake, tone: "text-violet-600 dark:text-violet-400" },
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

      <AdminCard title="Kullanıcı dizini" description="Ada, kullanıcı adına veya e-postaya göre ara; satıra tıklayarak hesabı yönet." icon={Users} padded={false}>
        <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Kullanıcı adı, ad veya e-posta ara…"
              aria-label="Kullanıcı ara"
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
                className={cn(
                  "h-9 shrink-0 rounded-xl px-3 text-xs font-semibold transition",
                  filter === item.id ? "bg-primary text-primary-foreground shadow-sm" : "bg-secondary/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? <div className="p-4 sm:p-5"><AdminAlert tone="danger">{error}</AdminAlert></div> : null}

        {filtered.length === 0 ? (
          <div className="p-4 sm:p-5">
            <AdminEmpty icon={UserRound} title="Kullanıcı bulunamadı" description="Arama terimini kısalt veya süzgeci değiştir." />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {filtered.map((user) => (
              <li key={user.id}>
                <button
                  type="button"
                  onClick={() => openUser(user)}
                  className="group flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-secondary/30 focus-visible:bg-secondary/30 focus-visible:outline-none sm:px-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-foreground">
                    {initials(user)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-sm font-bold">{user.username ? `@${user.username}` : user.name}</span>
                      {user.roles.slice(0, 2).map((role) => (
                        <AdminBadge key={role.id} tone="primary">{role.name}</AdminBadge>
                      ))}
                      {user.activeSanctions > 0 ? <AdminBadge tone="danger">{user.activeSanctions} yaptırım</AdminBadge> : null}
                      {user.frozenAt ? <AdminBadge tone="warning">dondurulmuş</AdminBadge> : null}
                      {!user.emailVerified ? <AdminBadge>doğrulanmamış</AdminBadge> : null}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.7rem] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 truncate"><Mail className="size-3" aria-hidden="true" />{user.email}</span>
                      <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" aria-hidden="true" />{formatDate(user.createdAt)}</span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      {selected ? (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Paneli kapat" className="animate-fade-in absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.username ?? selected.name} hesabı`}
            className="animate-sheet-in absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-float sm:inset-x-auto sm:right-0 sm:top-0 sm:h-full sm:max-h-none sm:w-[27rem] sm:rounded-none"
          >
            <header className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-xs font-bold text-primary">{initials(selected)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{selected.username ? `@${selected.username}` : selected.name}</p>
                <p className="truncate text-[0.7rem] text-muted-foreground">{selected.email}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="grid size-9 place-items-center rounded-xl text-muted-foreground transition hover:bg-accent hover:text-foreground" aria-label="Kapat">
                <X className="size-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="flex flex-wrap gap-1.5">
                {selected.roles.length === 0 ? <AdminBadge>rolsüz</AdminBadge> : selected.roles.map((role) => <AdminBadge key={role.id} tone="primary">{role.name}</AdminBadge>)}
                {selected.emailVerified ? <AdminBadge tone="success">e-posta doğrulandı</AdminBadge> : <AdminBadge tone="warning">doğrulanmamış</AdminBadge>}
                {selected.frozenAt ? <AdminBadge tone="warning">dondurulmuş</AdminBadge> : null}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-secondary/40 p-2.5">
                  <dt className="text-muted-foreground">Kayıt</dt>
                  <dd className="mt-0.5 font-semibold">{formatDate(selected.createdAt)}</dd>
                </div>
                <div className="rounded-xl bg-secondary/40 p-2.5">
                  <dt className="text-muted-foreground">Aktif yaptırım</dt>
                  <dd className="mt-0.5 font-semibold">{selected.activeSanctions}</dd>
                </div>
                <div className="col-span-2 rounded-xl bg-secondary/40 p-2.5">
                  <dt className="text-muted-foreground">Kimlik</dt>
                  <dd className="mt-0.5 break-all font-mono text-[0.68rem]">{selected.id}</dd>
                </div>
              </dl>

              {notice ? <AdminAlert tone={notice.tone === "success" ? "success" : "danger"} className="mt-3">{notice.text}</AdminAlert> : null}

              {canManage ? (
                <section className="mt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Hesap işlemleri</h3>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => void accountAction("verify_email")} disabled={detailBusy || selected.emailVerified} className={adminButtonClass("secondary", "sm")}>
                      <BadgeCheck className="size-4" aria-hidden="true" />
                      {selected.emailVerified ? "Doğrulanmış" : "Doğrula"}
                    </button>
                    <button type="button" onClick={() => void accountAction(selected.frozenAt ? "unfreeze" : "freeze")} disabled={detailBusy} className={adminButtonClass(selected.frozenAt ? "secondary" : "danger", "sm")}>
                      <Snowflake className="size-4" aria-hidden="true" />
                      {selected.frozenAt ? "Hesabı aç" : "Dondur"}
                    </button>
                  </div>
                </section>
              ) : null}

              {canSanction && allowedSanctionTypes.length > 0 ? (
                <section className="mt-4 rounded-xl border border-border/70 p-3">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Gavel className="size-3.5" aria-hidden="true" /> Yaptırım uygula
                  </h3>
                  <div className="mt-2 flex flex-col gap-2.5">
                    <label className={adminLabelClass}>
                      Tür
                      <select value={sanctionType} onChange={(event) => setSanctionType(event.target.value as SanctionType)} className={cn(adminInputClass, "mt-1 font-normal")}>
                        {allowedSanctionTypes.map((type) => (
                          <option key={type} value={type}>{SANCTION_LABELS[type]}</option>
                        ))}
                      </select>
                    </label>
                    {sanctionType === "temp_ban" ? (
                      <label className={adminLabelClass}>
                        Bitiş
                        <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className={cn(adminInputClass, "mt-1 font-normal")} />
                      </label>
                    ) : null}
                    <label className={adminLabelClass}>
                      Gerekçe
                      <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} maxLength={500} placeholder="Denetim günlüğüne yazılır" className={cn(adminTextareaClass, "mt-1 font-normal")} />
                    </label>
                    <button type="button" onClick={() => void issueSanction()} disabled={detailBusy || !reason.trim()} className={adminButtonClass("danger", "sm")}>
                      <ShieldAlert className="size-4" aria-hidden="true" />
                      Uygula
                    </button>
                  </div>
                </section>
              ) : null}

              {canManage ? (
                <section className="mt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Yaptırım geçmişi</h3>
                  {sanctions === null ? (
                    <div className="mt-2 space-y-2"><div className="skeleton h-12" /><div className="skeleton h-12" /></div>
                  ) : sanctions.length === 0 ? (
                    <p className={cn(adminHintClass, "mt-2")}>Kayıtlı yaptırım yok.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2">
                      {sanctions.map((sanction) => {
                        const active = sanction.active;
                        return (
                          <li key={sanction.id} className="rounded-xl border border-border/70 p-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <AdminBadge tone={active ? "danger" : "neutral"}>{SANCTION_LABELS[sanction.type as SanctionType] ?? sanction.type}</AdminBadge>
                              <span className="text-[0.68rem] text-muted-foreground">{formatDate(sanction.issuedAt)}</span>
                              {sanction.revokedAt ? <AdminBadge tone="success">kaldırıldı</AdminBadge> : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed">{sanction.reason}</p>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span className="text-[0.65rem] text-muted-foreground">@{sanction.issuedByUsername ?? "?"}</span>
                              {active ? (
                                <button type="button" onClick={() => void revokeSanction(sanction.id)} disabled={detailBusy} className={adminButtonClass("ghost", "sm")}>
                                  <CircleSlash className="size-3.5" aria-hidden="true" /> Kaldır
                                </button>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              ) : null}

              {canRoles ? (
                <Link href="/moderasyon/roller" className={cn(adminButtonClass("secondary", "sm"), "mt-4 w-full")}>
                  <KeyRound className="size-4" aria-hidden="true" /> Rolleri yönet
                </Link>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
