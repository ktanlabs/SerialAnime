"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PERMISSIONS, type Permission } from "@serialanime/shared";

interface RoleItem {
  id: string;
  name: string;
  permissions: Permission[];
  isSystem: boolean;
  memberCount: number;
}

const ERRORS: Record<string, string> = {
  invalid_name: "Rol adı 1–60 karakter olmalı.",
  invalid_permissions: "En az bir geçerli izin seçmelisin.",
  id_taken: "Bu adla bir rol zaten var.",
  user_not_found: "Bu kullanıcı adıyla bir kullanıcı bulunamadı.",
  role_not_found: "Bu rol bulunamadı.",
  forbidden: "Rol yönetimi için yetkin yok.",
};

export function RoleManager() {
  const [roles, setRoles] = useState<RoleItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<Permission>>(new Set());
  const [assignUsername, setAssignUsername] = useState("");
  const [assignRoleId, setAssignRoleId] = useState("");

  async function fetchRoles(): Promise<RoleItem[]> {
    const response = await fetch("/api/admin/roles", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = (await response.json()) as { roles: RoleItem[] };
    return data.roles;
  }

  async function load() {
    try {
      const rows = await fetchRoles();
      setRoles(rows);
      setAssignRoleId((current) => current || rows[0]?.id || "");
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    let alive = true;
    fetchRoles()
      .then((rows) => {
        if (!alive) return;
        setRoles(rows);
        setAssignRoleId((current) => current || rows[0]?.id || "");
      })
      .catch(() => {
        if (alive) setLoadError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function call(url: string, method: "POST" | "DELETE", body: unknown, successText: string) {
    setMessage(null);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "İşlem tamamlanamadı." });
        return false;
      }
      setMessage({ tone: "success", text: successText });
      return true;
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
      return false;
    }
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || selected.size === 0) return;
    if (await call("/api/admin/roles", "POST", { name, permissions: [...selected] }, "Rol oluşturuldu.")) {
      setName("");
      setSelected(new Set());
      await load();
    }
  }

  async function assign(revoke: boolean) {
    if (!assignUsername.trim() || !assignRoleId) return;
    const ok = await call(
      "/api/admin/roles/assign",
      revoke ? "DELETE" : "POST",
      { username: assignUsername.trim().toLowerCase(), roleId: assignRoleId },
      revoke ? "Rol geri alındı." : "Rol atandı.",
    );
    if (ok) await load();
  }

  function togglePermission(permission: Permission) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });
  }

  if (loadError) return <p className="text-sm text-destructive">Roller yüklenemedi.</p>;
  if (roles === null) return <div className="h-24 animate-pulse rounded-card bg-muted" role="status" aria-label="Roller yükleniyor" />;

  const field = "h-11 rounded-xl border border-border bg-bg px-3 font-normal outline-none focus:border-primary";

  return (
    <div className="flex flex-col gap-4">
      {message ? (
        <p role={message.tone === "danger" ? "alert" : "status"} className={`text-sm ${message.tone === "danger" ? "text-destructive" : "text-success"}`}>
          {message.text}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {roles.map((role) => (
          <li key={role.id} className="rounded-card border border-border bg-card p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                {role.name}
                {role.isSystem ? <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">sistem</span> : null}
              </span>
              <span className="text-xs text-muted-foreground">{role.memberCount} kişi</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{role.permissions.join(", ")}</p>
          </li>
        ))}
      </ul>

      <form onSubmit={createRole} className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
        <h3 className="text-sm font-semibold">Yeni rol</h3>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rol adı" className={field} />
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {PERMISSIONS.map((permission) => (
            <label key={permission} className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.has(permission)} onChange={() => togglePermission(permission)} className="size-4 accent-[var(--accent)]" />
              {permission}
            </label>
          ))}
        </div>
        <button type="submit" disabled={!name.trim() || selected.size === 0} className="h-11 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
          Rolü oluştur
        </button>
      </form>

      <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
        <h3 className="text-sm font-semibold">Kullanıcıya rol ata / geri al</h3>
        <input value={assignUsername} onChange={(e) => setAssignUsername(e.target.value)} placeholder="Kullanıcı adı" autoCapitalize="none" spellCheck={false} className={field} />
        <select value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)} className={field}>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button type="button" onClick={() => void assign(false)} disabled={!assignUsername.trim()} className="h-11 flex-1 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
            Ata
          </button>
          <button type="button" onClick={() => void assign(true)} disabled={!assignUsername.trim()} className="h-11 flex-1 rounded-lg bg-muted text-sm font-semibold disabled:opacity-50">
            Geri al
          </button>
        </div>
      </div>
    </div>
  );
}
