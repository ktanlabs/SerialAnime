"use client";

import { useEffect } from "react";
import { useIsTv } from "@/lib/platform/capacitor";

export function TvModeSync() {
  const tv = useIsTv();
  useEffect(() => {
    document.documentElement.classList.toggle("tv", tv);
    return () => document.documentElement.classList.remove("tv");
  }, [tv]);
  return null;
}