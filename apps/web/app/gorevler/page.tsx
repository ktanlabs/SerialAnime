import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { QuestList } from "@/components/gamification/QuestList";
import { PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Görevler" };
export const dynamic = "force-dynamic";

export default async function QuestsPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Kazan"
        title="Görevler"
        description="Günlük, haftalık ve sezonluk görevleri tamamla; XP ve Sakura biriktir."
      />

      {!user ? (
        <SignedOutCard
          icon={Trophy}
          title="Görevler hesabına bağlı"
          description="İlerlemen, serilerin ve kazandığın Sakura hesabında saklanır. Giriş yaptıktan sonra bu sayfa açılır."
          bullets={[
            "Bölüm izle, yorum yap, liste oluştur — her biri XP ve Sakura kazandırır.",
            "Günlük görevler her gün, haftalık görevler pazartesi yenilenir.",
            "Seviye atladıkça rozet açılır; rozetler profilde ve gönderilerinde görünür.",
          ]}
          next="/gorevler"
        />
      ) : (
        <QuestList />
      )}
    </div>
  );
}
