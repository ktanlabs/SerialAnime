import type { Metadata } from "next";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export const metadata: Metadata = { title: "Topluluk" };

export default function CommunityPage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Topluluk</h1>
      <PhasePlaceholder
        title="Gönderi akışı"
        description="Sana Özel ve Takip Ettiklerin sekmeleri, gönderiler, anketler ve anime tartışmaları."
        phase={4}
      />
    </div>
  );
}
