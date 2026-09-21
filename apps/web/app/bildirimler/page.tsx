import type { Metadata } from "next";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export const metadata: Metadata = { title: "Bildirimler" };

export default function NotificationsPage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Bildirimler</h1>
      <PhasePlaceholder
        title="Tüm bildirimler"
        description="Takip, yorum, beğeni ve sistem filtreleriyle bildirim geçmişin."
        phase={4}
      />
    </div>
  );
}
