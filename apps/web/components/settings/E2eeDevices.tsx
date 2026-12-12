"use client";

import { useCallback, useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { currentDeviceId } from "@/lib/community/e2ee/client";

interface DeviceRow {
  deviceId: string;
  label: string | null;
  createdAt: string;
}

/** Şifreli mesaj cihazların: bu tarayıcı ve diğerleri. Kaldırılan cihaz, kaldırıldıktan sonra gönderilen mesajları okuyamaz. */
export function E2eeDevices({ userId }: { userId: string }) {
  const [devices, setDevices] = useState<DeviceRow[] | null>(null);
  const [thisDevice, setThisDevice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDevices = useCallback(async (): Promise<DeviceRow[]> => {
    const response = await fetch("/api/e2ee/devices", { cache: "no-store" });
    if (!response.ok) throw new Error();
    return ((await response.json()) as { devices: DeviceRow[] }).devices;
  }, []);

  const load = useCallback(async () => {
    try {
      setDevices(await fetchDevices());
    } catch {
      setError("Cihazlar yüklenemedi.");
    }
    setThisDevice(await currentDeviceId(userId).catch(() => null));
  }, [fetchDevices, userId]);

  useEffect(() => {
    let alive = true;
    fetchDevices()
      .then((rows) => {
        if (alive) setDevices(rows);
      })
      .catch(() => {
        if (alive) setError("Cihazlar yüklenemedi.");
      });
    currentDeviceId(userId)
      .then((id) => {
        if (alive) setThisDevice(id);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [fetchDevices, userId]);

  async function remove(deviceId: string) {
    setBusy(deviceId);
    setError(null);
    try {
      const response = await fetch(`/api/e2ee/devices/${deviceId}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      await load();
    } catch {
      setError("Cihaz kaldırılamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  if (devices === null) return error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">Yükleniyor…</p>;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Mesajların her cihazın kendi anahtarıyla çözülür; anahtar cihazından çıkmaz. Anahtarı olmayan yeni bir cihaz eski mesajları okuyamaz. En fazla 5 cihaz
        kaydedebilirsin.
      </p>
      {devices.length === 0 ? <p className="text-sm text-muted-foreground">Henüz kayıtlı cihaz yok. Mesajlar sayfasını açtığında bu tarayıcı kaydedilir.</p> : null}
      <ul className="flex flex-col gap-2">
        {devices.map((device) => (
          <li key={device.deviceId} className="flex items-center gap-3 rounded-card bg-muted p-3">
            <Smartphone className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {device.label ?? "Cihaz"}
                {device.deviceId === thisDevice ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-primary">Bu cihaz</span> : null}
              </p>
              <p className="text-xs text-muted-foreground">Eklendi: {new Date(device.createdAt).toLocaleDateString("tr-TR")}</p>
            </div>
            <button type="button" disabled={busy !== null} onClick={() => void remove(device.deviceId)} className="h-11 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold disabled:opacity-50">
              {busy === device.deviceId ? "…" : "Kaldır"}
            </button>
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
