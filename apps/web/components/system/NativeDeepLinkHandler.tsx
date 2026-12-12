"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { closeExternalBrowser, getLaunchUrl, isNativeApp, onAppUrlOpen } from "@/lib/platform/capacitor";

async function handleHandoffUrl(url: string, router: ReturnType<typeof useRouter>) {
  const match = url.match(/[?&]code=([^&]+)/);
  const code = match && match[1] ? decodeURIComponent(match[1]) : null;
  if (!code) return;
  try {
    await closeExternalBrowser();
    const response = await fetch(`/api/auth/handoff/exchange?code=${encodeURIComponent(code)}`, {
      credentials: "include",
    });
    if (!response.ok) throw new Error("exchange_failed");
    router.push("/hesabi-tamamla");
    router.refresh();
  } catch {
    router.push("/giris?google=hata");
  }
}

export function NativeDeepLinkHandler() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;

    const handle = (url: string) => {
      if (url.includes("auth/handoff")) {
        void handleHandoffUrl(url, router);
      }
    };

    const remove = onAppUrlOpen(handle);

    void (async () => {
      const launchUrl = await getLaunchUrl();
      if (launchUrl) handle(launchUrl);
    })();

    return () => remove();
  }, [router]);

  return null;
}