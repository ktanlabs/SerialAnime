type CacheEntry = {
  expiresAt: number;
  promise: Promise<unknown>;
};

const sharedCache = new Map<string, CacheEntry>();

/**
 * Aynı URL'ye kısa aralıklarla yapılan istemci isteklerini tek bir uçuşa indirger.
 * TTL süresince aynı yanıt paylaşılır; hata durumunda önbellekten silinir.
 */
export function fetchSharedJson<T>(url: string, ttlMs = 30_000): Promise<T> {
  const now = Date.now();
  const existing = sharedCache.get(url);
  if (existing && existing.expiresAt > now) {
    return existing.promise as Promise<T>;
  }

  const promise = fetch(url, { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return (await response.json()) as T;
    })
    .catch((error: unknown) => {
      sharedCache.delete(url);
      throw error;
    });

  sharedCache.set(url, {
    expiresAt: now + ttlMs,
    promise,
  });

  return promise;
}

export function invalidateSharedJson(url?: string): void {
  if (!url) {
    sharedCache.clear();
    return;
  }
  sharedCache.delete(url);
}
