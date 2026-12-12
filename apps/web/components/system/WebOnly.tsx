"use client";

import { useSyncExternalStore } from "react";
import { isNativeApp } from "@/lib/platform/capacitor";

export function WebOnly({ children }: { children: React.ReactNode }) {
  const native = useSyncExternalStore(
    () => () => undefined,
    () => isNativeApp(),
    () => false,
  );
  if (native) return null;
  return <>{children}</>;
}