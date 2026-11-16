import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Küçük, bağımlılıksız sorgu katmanı: anahtar bazlı bellek önbelleği + abonelik.
 * Sitenin verisi hızlı değiştiği için ekran açıldığında bayat kayıt hemen gösterilir,
 * ardından sessizce tazelenir (stale-while-revalidate).
 */
interface Entry {
  data: unknown;
  at: number;
  error: unknown;
}

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

const FRESH_MS = 15_000;

function emit(key: string): void {
  for (const listener of listeners.get(key) ?? []) listener();
}

function subscribeKey(key: string, listener: () => void): () => void {
  const set = listeners.get(key) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(key, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
  };
}

/** `key` ile başlayan tüm önbellek kayıtlarını geçersiz kılar (ör. "library"). */
export function invalidate(prefix: string): void {
  for (const key of [...cache.keys()]) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(`${prefix}?`)) {
      cache.delete(key);
      emit(key);
    }
  }
}

export function setQueryData<T>(key: string, data: T): void {
  cache.set(key, { data, at: Date.now(), error: null });
  emit(key);
}

export interface QueryResult<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  refresh: () => void;
}

/**
 * `key` null ise istek atılmaz (ör. oturum yokken). `fetcher` çağıran tarafından
 * `useCallback` ile sabitlenmelidir; anahtar değişince sorgu yeniden çalışır.
 */
export function useQuery<T>(key: string | null, fetcher: () => Promise<T>, options?: { maxAgeMs?: number }): QueryResult<T> {
  const maxAge = options?.maxAgeMs ?? FRESH_MS;
  const [, force] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(
    async (forceFetch: boolean) => {
      if (!key) return;
      const existing = cache.get(key);
      const fresh = existing !== undefined && Date.now() - existing.at < maxAge && existing.error === null;
      if (!forceFetch && fresh) return;

      try {
        const data = await fetcherRef.current();
        cache.set(key, { data, at: Date.now(), error: null });
      } catch (error) {
        // Elde veri varsa hatayı göstermek yerine bayat veriyle devam et.
        const previous = cache.get(key);
        cache.set(key, { data: previous?.data ?? null, at: previous?.at ?? 0, error });
      }
      emit(key);
    },
    [key, maxAge],
  );

  useEffect(() => {
    if (!key) return;
    force(0);
    void run(false);
    const unsubscribe = subscribeKey(key, () => force((value) => value + 1));
    return unsubscribe;
  }, [key, run]);

  const refresh = useCallback(() => {
    if (key) invalidate(key);
    void run(true);
  }, [key, run]);

  const entry = key ? cache.get(key) : undefined;
  return {
    data: (entry?.data as T | undefined) ?? null,
    error: entry?.error ?? null,
    loading: key !== null && entry === undefined,
    refresh,
  };
}
