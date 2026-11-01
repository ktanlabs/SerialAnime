import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { isE2eeConfigured } from "@/lib/community/e2ee/types";
import { activeE2eeAdapter } from "@/lib/community/e2ee/registry";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };

/**
 * Uçtan uca şifreleme kütüphanesi bağlanana kadar mesajlaşma BİLEREK kapalı — bkz. lib/e2ee/types.ts.
 * Alt yapı (cihaz/anahtar şeması, sohbet realtime rölesi) hazır; bu sayfa yalnızca kütüphane
 * seçilip doğrulandığında gerçek bir gelen kutusuna dönüşecek.
 */
export default function MessagesPage() {
  const ready = isE2eeConfigured(activeE2eeAdapter);

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Mesajlar</h1>

      {!ready ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-line bg-surface p-8 text-center">
          <Lock className="size-8 text-muted" aria-hidden="true" />
          <p className="font-semibold">Mesajlaşma hazırlanıyor</p>
          <p className="max-w-sm text-sm text-muted">
            Mesajların uçtan uca şifreli olacak. Şifreleme kütüphanesi bağlanmadan bu bölüm
            açılmayacak — şifrelenmemiş mesajlaşmayı hiçbir zaman geçici bir çözüm olarak sunmayız.
          </p>
        </div>
      ) : null}
    </div>
  );
}
