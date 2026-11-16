import { useSyncExternalStore } from "react";

/** localStorage yoksa (özel mod, kısıtlı WebView) bellek içi çalışır — uygulama yine açılır. */
function storage(): Storage | null {
  try {
    const probe = "__sa_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

const memory = new Map<string, string>();

function readRaw(key: string): string | null {
  const store = storage();
  if (store) return store.getItem(key);
  return memory.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  const store = storage();
  if (store) {
    try {
      store.setItem(key, value);
      return;
    } catch {
      /* kota doldu: bellek içi yedeğe düş */
    }
  }
  memory.set(key, value);
}

export interface PersistentStore<T> {
  key: string;
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(listener: () => void): () => void;
  reset(): void;
}

/**
 * Küçük, bağımlılıksız kalıcı depo. Tek bir dinleyici kümesi tutar; React tarafı
 * `useStore` ile `useSyncExternalStore` üzerinden bağlanır (gereksiz render yok).
 */
export function createPersistentStore<T>(key: string, initial: T): PersistentStore<T> {
  let value: T = initial;
  let hydrated = false;
  const listeners = new Set<() => void>();

  function hydrate(): void {
    if (hydrated) return;
    hydrated = true;
    const raw = readRaw(key);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<T> | T;
      if (parsed && typeof parsed === "object") {
        value = Array.isArray(initial) ? (parsed as T) : { ...initial, ...(parsed as Partial<T>) };
      }
    } catch {
      /* bozuk kayıt: varsayılanla devam */
    }
  }

  function persist(): void {
    writeRaw(key, JSON.stringify(value));
  }

  return {
    key,
    get() {
      hydrate();
      return value;
    },
    set(next) {
      hydrate();
      const resolved = typeof next === "function" ? (next as (prev: T) => T)(value) : next;
      value = resolved;
      persist();
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset() {
      value = initial;
      persist();
      for (const listener of listeners) listener();
    },
  };
}

export function useStore<T>(store: PersistentStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
