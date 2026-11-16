import { useCallback, useEffect, useState } from "react";
import { api, signOut } from "./api";
import { createPersistentStore, useStore } from "./store";
import { getToken, onUnauthorized, useApiBase } from "./config";
import { invalidate, useQuery } from "./query";
import type { Bootstrap } from "./dto";

/**
 * Oturum değişim sayacı: giriş/çıkış ve 401 sonrası tüm ekranlar yeniden çözümlenir.
 * (React ağacının dışındaki token deposu değiştiğinde abonelere haber verir.)
 */
const sessionTick = createPersistentStore<{ n: number }>("serialanime.session-tick.v1", { n: 0 });

export function bumpSession(): void {
  sessionTick.set((current) => ({ n: current.n + 1 }));
}

/**
 * Oturum: `/api/app/bootstrap` tek çağrıda kullanıcı + okunmamış bildirim + izinleri verir.
 * Anahtar sunucu adresi, token varlığı ve sayaçtan oluşur.
 */
export function useSession() {
  const base = useApiBase();
  const tick = useStore(sessionTick).n;

  useEffect(() => {
    return onUnauthorized(() => {
      invalidate("bootstrap");
      bumpSession();
    });
  }, []);

  const key = base ? `bootstrap:${base}:${getToken() ? "auth" : "anon"}:${tick}` : null;
  const fetcher = useCallback(() => api.bootstrap(), []);
  const query = useQuery<Bootstrap>(key, fetcher, { maxAgeMs: 10_000 });

  const refresh = useCallback(() => {
    invalidate("bootstrap");
    bumpSession();
  }, []);

  return {
    data: query.data,
    loading: query.loading,
    error: query.error,
    user: query.data?.user ?? null,
    unreadCount: query.data?.unreadCount ?? 0,
    permissions: query.data?.permissions ?? [],
    features: query.data?.features ?? { postsEnabled: true, signupsEnabled: true },
    signedIn: Boolean(query.data?.user),
    refresh,
  };
}

/** Giriş/çıkış sonrası kullanıcıya özel önbelleği boşaltır. */
export function resetSessionCache(): void {
  for (const prefix of ["bootstrap", "home", "library", "profile", "timeline", "comments", "notifications", "catalog", "anime", "calendar"]) {
    invalidate(prefix);
  }
}

export async function logout(): Promise<void> {
  await signOut();
  resetSessionCache();
  bumpSession();
}
