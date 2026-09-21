import type { Metadata } from "next";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Profil</h1>
      <ProfileOverview />
      <PhasePlaceholder
        title="Vitrin, listeler ve rozetler"
        description="Profil özelleştirme, XP seviyesi ve başarımlar burada görünecek."
        phase={4}
      />
    </div>
  );
}
