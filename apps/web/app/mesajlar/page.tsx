import type { Metadata } from "next";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export const metadata: Metadata = { title: "Mesajlar" };

export default function MessagesPage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Mesajlar</h1>
      <PhasePlaceholder
        title="Uçtan uca şifreli mesajlar"
        description="Birebir sohbetlerin ve mesaj isteklerin burada olacak."
        phase={5}
      />
    </div>
  );
}
