/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { ANDROID_RELEASE, IOS_RELEASE } from "@/lib/app/release";
import { getAppVersion, getPlatform, isNativeApp, openExternalUrl, refreshTvStatus } from "@/lib/platform/capacitor";
import { buttonVariants } from "@/components/ui/button";

function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number(n) || 0);
  const pb = b.split(".").map((n) => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

export function NativeAppUpdatePrompt() {
  const [open, setOpen] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    void (async () => {
      const tv = await refreshTvStatus();
      if (cancelled || tv) return;
      const dismissed = sessionStorage.getItem("native_app_update_dismissed");
      if (dismissed) return;

    const platform = getPlatform();
    const release = platform === "ios" ? IOS_RELEASE : ANDROID_RELEASE;
    setLatestVersion(release.versionName);
    setDownloadUrl(release.versionName ? (platform === "ios" ? IOS_RELEASE.ipaPath : ANDROID_RELEASE.apkPath) : null);

    const installed = await getAppVersion();
    if (cancelled) return;
    setInstalledVersion(installed);
    if (installed && compareVersions(installed, release.versionName) < 0) {
      setOpen(true);
    }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const dismiss = useCallback(() => {
    sessionStorage.setItem("native_app_update_dismissed", "1");
    setOpen(false);
  }, []);

  const update = useCallback(() => {
    if (downloadUrl) void openExternalUrl(downloadUrl);
  }, [downloadUrl]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10000] grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-surface border bg-card p-6 shadow-float">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="kicker normal-case">Uygulama güncellemesi</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight">Uygulamaya Güncelleme Geldi!</h2>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Kapat"
            className="grid size-8 place-items-center rounded-control text-muted-foreground hover:bg-secondary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Yeni sürüm yayında: {latestVersion}. Kurulu sürüm: {installedVersion ?? "—"}. Yeni sürümü indirip kurarak
          güncel kal.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={update}
            className={buttonVariants({ variant: "default", size: "lg", className: "flex-1" })}
          >
            <Download className="size-4" aria-hidden="true" />
            Yeni sürümü indir
          </button>
          <button
            type="button"
            onClick={dismiss}
            className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1" })}
          >
            Daha sonra
          </button>
        </div>
      </div>
    </div>
  );
}