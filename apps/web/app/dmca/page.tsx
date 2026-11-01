import type { Metadata } from "next";
import { DmcaForm } from "@/components/legal/DmcaForm";

export const metadata: Metadata = {
  title: "Telif Hakkı ve DMCA",
  description: "Telif hakkı içerik kaldırma talebi gönder.",
};

/**
 * NOT: Bu sayfa yalnızca talep FORMUNU içerir. Bir "DMCA Politikası" metni (SerialAnime'nin yükümlülükleri,
 * karşı bildirim süreci, tekrarlayan ihlalci politikası vb.) hukuki nitelikte olduğundan bilinçli olarak
 * yazılmadı — yayına almadan önce avukat incelemesinden geçen bir metin eklenmeli (bkz. docs/faz7-plan.md).
 */
export default function DmcaPage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Telif Hakkı ve DMCA</h1>
      <p className="text-sm text-muted">
        Telif hakkına sahip olduğun bir eserin SerialAnime&apos;de izinsiz kullanıldığını düşünüyorsan aşağıdaki formu doldur.
        Talepler ekibimiz tarafından incelenir.
      </p>
      <DmcaForm />
    </div>
  );
}
