"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Hidrasyon tamamlandı mı? Sunucuda `false`, istemcide `true` döner.
 * Tema gibi yalnızca tarayıcıda bilinen değerleri render ederken kullanılır:
 * `useEffect` + `setState` yerine abonelik tabanlı okuma (React kurallarına uygun, ek render yok).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
