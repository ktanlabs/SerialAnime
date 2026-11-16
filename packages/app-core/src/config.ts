import { createPersistentStore, useStore } from "./store";

/**
 * Uygulama sitenin kendisine bağlanır: aynı Next.js backend'i, aynı veritabanı, aynı kurallar.
 * Sunucu adresi ilk açılışta sorulur ve Ayarlar'dan değiştirilebilir (yerel/preview dağıtımları için).
 */
export const DEFAULT_SERVER = "https://serialanime.vercel.app";

const serverStore = createPersistentStore<{ base: string }>("serialanime.server.v1", { base: DEFAULT_SERVER });

export function normalizeBase(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function apiBase(): string {
  return normalizeBase(serverStore.get().base);
}

export function setApiBase(value: string): void {
  serverStore.set({ base: normalizeBase(value) });
}

export function useApiBase(): string {
  return useStore(serverStore).base;
}

/* ------------------------------------------------------------------ oturum --- */

const TOKEN_KEY = "serialanime.token.v1";
let memoryToken: string | null = null;

function storage(): Storage | null {
  try {
    window.localStorage.setItem("__sa_probe__", "1");
    window.localStorage.removeItem("__sa_probe__");
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  if (memoryToken) return memoryToken;
  memoryToken = storage()?.getItem(TOKEN_KEY) ?? null;
  return memoryToken;
}

export function setToken(token: string | null): void {
  memoryToken = token;
  const store = storage();
  if (!store) return;
  if (token) store.setItem(TOKEN_KEY, token);
  else store.removeItem(TOKEN_KEY);
}

/** 401 geldiğinde dinleyiciler oturumu kapatır (ekranlar giriş akışına döner). */
const unauthorizedListeners = new Set<() => void>();

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function emitUnauthorized(): void {
  setToken(null);
  for (const listener of unauthorizedListeners) listener();
}
