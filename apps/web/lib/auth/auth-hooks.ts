"use client";

import { useEffect, useState } from "react";
import { pwnedCount, validateUsername } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";

export type PwnedState = "idle" | "checking" | "safe" | "pwned" | "unknown";

/**
 * Şifreyi HIBP'e k-anonymity ile sorar (yalnızca SHA-1'in ilk 5 hanesi ağa çıkar).
 * `eligible` false ise (ör. şifre henüz politikayı geçmiyor) sorgu yapılmaz.
 * Sonuç yalnızca ait olduğu şifre için geçerlidir; şifre değişince "checking" durumuna döner.
 */
export function usePwnedStatus(password: string, eligible: boolean): PwnedState {
  const [checked, setChecked] = useState<{ password: string; count: number | null } | null>(null);

  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const count = await pwnedCount(password, { signal: controller.signal });
      if (!controller.signal.aborted) setChecked({ password, count });
    }, 600);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [password, eligible]);

  if (!eligible) return "idle";
  if (checked === null || checked.password !== password) return "checking";
  if (checked.count === null) return "unknown";
  return checked.count > 0 ? "pwned" : "safe";
}

export type AvailabilityState = "idle" | "checking" | "available" | "taken" | "unknown";

/** Kullanıcı adı uygunluğunu (debounce ile) sorar. Geçersiz biçimde sorgu yapmaz. */
export function useUsernameAvailability(input: string): AvailabilityState {
  const parsed = validateUsername(input);
  const candidate = parsed.ok ? parsed.value : null;
  const [checked, setChecked] = useState<{ username: string; result: "available" | "taken" | "unknown" } | null>(null);

  useEffect(() => {
    if (candidate === null) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let result: "available" | "taken" | "unknown" = "unknown";
      try {
        const response = await authClient.isUsernameAvailable({ username: candidate });
        if (response.data) result = response.data.available ? "available" : "taken";
      } catch {
        result = "unknown";
      }
      if (!cancelled) setChecked({ username: candidate, result });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [candidate]);

  if (candidate === null) return "idle";
  if (checked === null || checked.username !== candidate) return "checking";
  return checked.result;
}
