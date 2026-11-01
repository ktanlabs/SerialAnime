"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Sunucuda `false`, tarayıcıda hidrasyon sonrası `true`.
 * Saat dilimi gibi yalnızca istemcide bilinen değerlerde hidrasyon uyuşmazlığını önler.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
