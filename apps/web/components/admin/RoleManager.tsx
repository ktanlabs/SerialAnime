"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, KeyRound, Lock, Plus, Search, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { PERMISSION_GROUPS, SYSTEM_ROLES, type Permission } from "@serialanime/shared";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  AdminEmpty,
  adminButtonClass,
  adminHintClass,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminUI";
import { cn } from "@/lib/core/cn";

interface RoleItem {
  id: string;
  name: string;
  permissions: Permission[];
  isSystem: boolean;
  memberCount: number;
}

interface UserHit {
  id: string;
  username: string | null;
  name: string;
  email: string;
  roles: Array<{ id: string; name: string }>;
}

const ERRORS: Record<string, string> = {
  invalid_name: "Rol adı 1–60 karakter olmalı.",
  invalid_permissions: "En az bir geçerli izin seçmelisin.",
  id_taken: "Bu adla bir rol zaten var.",
  user_not_found: "Bu kullanıcı bulunamadı.",
  role_not_found: "Bu rol bulunamadı.",
  protected_role: "Kurucu rolünün izinleri kısıtlanamaz; sistem rolleri silinemez.",
  forbidden: "Rol yönetimi için yetkin yok.",
};

const SYSTEM_DESCRIPTIONS = new Map(SYSTEM_ROLES.map((role) => [role.id, role.description]));

function roleDescription(role: RoleItem): string {
  return SYSTEM_DESCRIPTIONS.get(role.id) ?? "Özel rol: izinleri aşağıdan düzenleyebilirsin.";
}

export function RoleManager() {
  const [roles, setRoles] = useState<RoleItem[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPermissions, setDraftPermissions] = useState<Set<Permission>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPermissions, setNewPermissions] = useState<Set<Permission>>(new Set());

  const [userQuery, setUserQuery] = useState("");
  const [userHits, setUserHits] = useState<UserHit[] | null>(null);
  const [targetUser, setTargetUser] = useState<UserHit | null>(null);
  const [assignRoleId, setAssignRoleId] = useState("");

  const selected = roles?.find((role) => role.id === selectedId) ?? null;

  const fetchRoles = useCallback(async (): Promise<RoleItem[]> => {
    const response = await fetch("/api/admin/roles", { cache: "no-store" });
    if (!response.ok) throw new Error("roles_load_failed");
    const data = (await response.json()) as { roles: RoleItem[] };
    return data.roles;
  }, []);

  const chooseRole = useCallback((role: RoleItem) => {
    setSelectedId(role.id);
    setDraftName(role.name);
    setDraftPermissions(new Set(role.permissions));
  }, []);

  const load = useCallback(async () => {
    try {
      const rows = await fetchRoles();
      setRoles(rows);
      setSelectedId((current) => {
        const nextId = current && rows.some((role) => role.id === current) ? current : rows[0]?.id ?? null;
        const nextRole = rows.find((role) => role.id === nextId);
        if (nextRole) {
          setDraftName(nextRole.name);
          setDraftPermissions(new Set(nextRole.permissions));
        }
        return nextId;
      });
      setAssignRoleId((current) => (current && rows.some((role) => role.id === current) ? current : rows[0]?.id ?? ""));
    } catch {
      setRoles([]);
      setMessage({ tone: "danger", text: "Roller yüklenemedi. Sayfayı yenile." });
    }
  }, [fetchRoles]);

  useEffect(() => {
    let alive = true;
    fetchRoles()
      .then((rows) => {
        if (!alive) return;
        setRoles(rows);
        const first = rows[0] ?? null;
        if (first) {
          setSelectedId(first.id);
          setDraftName(first.name);
          setDraftPermissions(new Set(first.permissions));
        }
        setAssignRoleId(first?.id ?? "");
      })
      .catch(() => {
        if (alive) {
          setRoles([]);
          setMessage({ tone: "danger", text: "Roller yüklenemedi. Sayfayı yenile." });
        }
      });
    return () => {
      alive = false;
    };
  }, [fetchRoles]);

  const dirty =
    selected !== null &&
    (draftName.trim() !== selected.name ||
      draftPermissions.size !== selected.permissions.length ||
      selected.permissions.some((permission) => !draftPermissions.has(permission)));

  const permissionCount = useMemo(() => draftPermissions.size, [draftPermissions]);

  function togglePermission(permission: Permission) {
    setDraftPermissions((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });
    setMessage(null);
  }

  function toggleGroup(permissions: readonly Permission[], on: boolean) {
    setDraftPermissions((current) => {
      const next = new Set(current);
      for (const permission of permissions) {
        if (on) next.add(permission);
        else next.delete(permission);
      }
      return next;
    });
    setMessage(null);
  }

  async function saveRole() {
    if (!selected || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/roles/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draftName,
          ...(selected.id === "kurucu" ? {} : { permissions: [...draftPermissions] }),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Rol kaydedilemedi." });
        return;
      }
      setMessage({ tone: "success", text: "Rol güncellendi." });
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusy(false);
    }
  }

  async function createRole() {
    if (busy || !newName.trim() || newPermissions.size === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, permissions: [...newPermissions] }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Rol oluşturulamadı." });
        return;
      }
      setCreating(false);
      setNewName("");
      setNewPermissions(new Set());
      setMessage({ tone: "success", text: "Yeni rol oluşturuldu." });
      await load();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusy(false);
    }
  }

  async function deleteRole(role: RoleItem) {
    if (!window.confirm(`"${role.name}" rolü silinsin mi? Bu rolü taşıyan ${role.memberCount} kişinin yetkisi kalkar.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/roles/${role.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Rol silinemedi." });
        return;
      }
      setMessage({ tone: "success", text: "Rol silindi." });
      setSelectedId(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function searchUsers() {
    const term = userQuery.trim();
    if (term.length < 2) return;
    try {
      const response = await fetch(`/api/admin/users?q=${encodeURIComponent(term)}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { users?: UserHit[] };
      setUserHits(response.ok ? data.users ?? [] : []);
    } catch {
      setUserHits([]);
    }
  }

  async function assign(revoke: boolean) {
    if (!targetUser || !assignRoleId) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/roles/assign", {
        method: revoke ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: targetUser.id, roleId: assignRoleId }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "İşlem tamamlanamadı." });
        return;
      }
      setMessage({ tone: "success", text: revoke ? "Rol geri alındı." : "Rol atandı." });
      await load();
      await searchUsers();
    } finally {
      setBusy(false);
    }
  }

  if (roles === null) {
    return (
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="skeleton h-72" />
        <div className="skeleton h-96" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {message ? <AdminAlert tone={message.tone === "success" ? "success" : "danger"}>{message.text}</AdminAlert> : null}

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <AdminCard
          title="Roller"
          description={`${roles.length} rol tanımlı`}
          icon={ShieldCheck}
          padded={false}
          action={
            <button type="button" onClick={() => setCreating((value) => !value)} className={adminButtonClass("soft", "sm")}>
              <Plus className="size-4" aria-hidden="true" />
              Yeni
            </button>
          }
        >
          {creating ? (
            <div className="border-b border-border/70 bg-secondary/25 p-3">
              <label className={adminLabelClass}>
                Rol adı
                <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Örn. Topluluk Yöneticisi" maxLength={60} className={cn(adminInputClass, "mt-1 font-normal")} />
              </label>
              <p className={cn(adminHintClass, "mt-2")}>İzinleri oluşturduktan sonra sağdaki matristen seçebilirsin.</p>
              <div className="mt-2 flex gap-1.5">
                <button type="button" onClick={() => void createRole()} disabled={busy || !newName.trim() || newPermissions.size === 0} className={adminButtonClass("primary", "sm")}>
                  Oluştur
                </button>
                <button type="button" onClick={() => setCreating(false)} className={adminButtonClass("ghost", "sm")}>
                  Vazgeç
                </button>
              </div>
              {newPermissions.size === 0 ? <p className="mt-1.5 text-[0.68rem] text-amber-600 dark:text-amber-400">En az bir izin seç.</p> : null}
            </div>
          ) : null}
          <ul className="max-h-[34rem] overflow-y-auto p-2">
            {roles.map((role) => {
              const active = role.id === selectedId;
              return (
                <li key={role.id}>
                  <button
                    type="button"
                    onClick={() => chooseRole(role)}
                    className={cn(
                      "w-full rounded-xl px-3 py-2.5 text-left transition",
                      active ? "bg-primary/10 ring-1 ring-primary/25" : "hover:bg-secondary/50",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate text-sm font-bold", active && "text-primary")}>{role.name}</span>
                      {role.isSystem ? <Lock className="size-3 shrink-0 text-muted-foreground" aria-label="Sistem rolü" /> : null}
                      <span className="ml-auto shrink-0 text-[0.65rem] tabular-nums text-muted-foreground">{role.memberCount} kişi</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[0.68rem] text-muted-foreground">
                      <KeyRound className="size-3" aria-hidden="true" />
                      {role.permissions.length} izin
                      {role.id === "kurucu" ? " · tüm yetkiler" : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </AdminCard>

        {selected ? (
          <AdminCard
            title={selected.name}
            description={roleDescription(selected)}
            icon={KeyRound}
            action={
              <div className="flex items-center gap-1.5">
                {selected.isSystem ? <AdminBadge tone="sky">Sistem rolü</AdminBadge> : <AdminBadge>Özel rol</AdminBadge>}
                {!selected.isSystem ? (
                  <button type="button" onClick={() => void deleteRole(selected)} className={adminButtonClass("danger", "sm")} aria-label="Rolü sil">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            }
          >
            <div className="flex flex-col gap-4">
              <label className={adminLabelClass}>
                Görünen ad
                <input value={draftName} onChange={(event) => setDraftName(event.target.value)} maxLength={60} className={cn(adminInputClass, "mt-1 font-normal")} />
              </label>

              {selected.id === "kurucu" ? (
                <AdminAlert tone="info" className="flex items-start gap-2">
                  <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Kurucu rolü her zaman tüm izinlere sahiptir; bu yüzden izinler kilitli.
                </AdminAlert>
              ) : null}

              <div className="flex flex-col gap-4">
                {PERMISSION_GROUPS.map((group) => {
                  const groupPermissions = group.permissions.map((permission) => permission.id);
                  const allOn = groupPermissions.every((permission) => draftPermissions.has(permission));
                  const someOn = groupPermissions.some((permission) => draftPermissions.has(permission));
                  return (
                    <section key={group.id} className="rounded-xl border border-border/70">
                      <header className="flex items-center gap-2 border-b border-border/70 bg-secondary/25 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold">{group.label}</p>
                          <p className="text-[0.68rem] text-muted-foreground">{group.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={selected.id === "kurucu"}
                          onClick={() => toggleGroup(groupPermissions, !allOn)}
                          className={cn(
                            "h-7 rounded-lg px-2 text-[0.68rem] font-bold transition disabled:opacity-40",
                            allOn ? "bg-primary/12 text-primary" : someOn ? "bg-amber-500/12 text-amber-700 dark:text-amber-400" : "bg-secondary text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {allOn ? "Tümü seçili" : someOn ? "Kısmi" : "Tümünü seç"}
                        </button>
                      </header>
                      <ul className="grid gap-1 p-2 sm:grid-cols-2">
                        {group.permissions.map((permission) => {
                          const checked = draftPermissions.has(permission.id);
                          return (
                            <li key={permission.id}>
                              <label
                                className={cn(
                                  "flex cursor-pointer items-start gap-2.5 rounded-lg p-2 transition",
                                  checked ? "bg-primary/[0.06]" : "hover:bg-secondary/40",
                                  selected.id === "kurucu" && "cursor-not-allowed opacity-70",
                                )}
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-[5px] border transition",
                                    checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
                                  )}
                                >
                                  {checked ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : null}
                                </span>
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={checked}
                                  disabled={selected.id === "kurucu"}
                                  onChange={() => togglePermission(permission.id)}
                                />
                                <span className="min-w-0">
                                  <span className="block text-[0.8rem] font-semibold leading-tight">{permission.label}</span>
                                  <span className="mt-0.5 block text-[0.68rem] leading-snug text-muted-foreground">{permission.description}</span>
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                <button type="button" onClick={() => void saveRole()} disabled={busy || !dirty || !draftName.trim()} className={adminButtonClass("primary")}>
                  {busy ? "Kaydediliyor…" : "Rolü kaydet"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selected) return;
                    setDraftName(selected.name);
                    setDraftPermissions(new Set(selected.permissions));
                  }}
                  disabled={!dirty}
                  className={adminButtonClass("secondary")}
                >
                  Geri al
                </button>
                <span className="ml-auto text-xs text-muted-foreground">
                  {permissionCount} izin seçili · {selected.memberCount} üye
                </span>
              </div>
            </div>
          </AdminCard>
        ) : (
          <AdminEmpty icon={ShieldCheck} title="Rol seç" description="Soldaki listeden bir rol seçerek izinlerini düzenle." />
        )}
      </div>

      <AdminCard title="Kullanıcıya rol ata" description="Kullanıcı adı veya e-posta ile ara, rolü ata ya da geri al." icon={UserPlus}>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_auto] lg:items-end">
          <label className={adminLabelClass}>
            Kullanıcı ara
            <div className="mt-1 flex gap-2">
              <input
                value={userQuery}
                onChange={(event) => setUserQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void searchUsers();
                  }
                }}
                placeholder="kullanıcı adı veya e-posta"
                className={cn(adminInputClass, "font-normal")}
              />
              <button type="button" onClick={() => void searchUsers()} className={adminButtonClass("secondary")} aria-label="Kullanıcı ara">
                <Search className="size-4" aria-hidden="true" />
              </button>
            </div>
          </label>
          <label className={adminLabelClass}>
            Rol
            <select value={assignRoleId} onChange={(event) => setAssignRoleId(event.target.value)} className={cn(adminInputClass, "mt-1 font-normal")}>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => void assign(false)} disabled={busy || !targetUser || !assignRoleId} className={adminButtonClass("primary")}>
              Ata
            </button>
            <button type="button" onClick={() => void assign(true)} disabled={busy || !targetUser || !assignRoleId} className={adminButtonClass("secondary")}>
              Geri al
            </button>
          </div>
        </div>

        {userHits !== null ? (
          userHits.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Eşleşen kullanıcı yok.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70">
              {userHits.slice(0, 6).map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => setTargetUser(hit)}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-2.5 text-left transition",
                      targetUser?.id === hit.id ? "bg-primary/8" : "hover:bg-secondary/40",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-xs font-bold">
                      {(hit.username ?? hit.name).slice(0, 2).toLocaleUpperCase("tr-TR")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{hit.username ? `@${hit.username}` : hit.name}</span>
                      <span className="block truncate text-[0.7rem] text-muted-foreground">{hit.email}</span>
                    </span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {hit.roles.length === 0 ? <AdminBadge>rolsüz</AdminBadge> : hit.roles.map((role) => <AdminBadge key={role.id} tone="primary">{role.name}</AdminBadge>)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {targetUser ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
            <Users className="size-3.5 shrink-0" aria-hidden="true" />
            Seçili kullanıcı: <span className="font-semibold text-foreground">@{targetUser.username ?? targetUser.name}</span>
          </p>
        ) : null}
      </AdminCard>
    </div>
  );
}
