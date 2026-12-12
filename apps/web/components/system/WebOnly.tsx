"use client";

import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/platform/capacitor";

export function WebOnly({ children }: { children: React.ReactNode }) {
  const [native, setNative] = useState(false);
  useEffect(() => {
    setNative(isNativeApp());
  }, []);
  if (native) return null;
  return <>{children}</>;
}