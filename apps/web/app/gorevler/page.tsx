import type { Metadata } from "next";
import { ShoppingBag, Trophy } from "lucide-react";
import { QuestList } from "@/components/gamification/QuestList";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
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
        description="Günlük, haftalık ve sezonluk görevleri tamamla; XP ve Sakura kazan."
        actions={
          user ? (
            <ButtonLink href="/market" variant="secondary" size="sm" icon={ShoppingBag}>
              Market
            </ButtonLink>
          ) : undefined
        }
      />
      {!user ? (
        <EmptyState
          icon={Trophy}
          title="Görevlerini görmek için giriş yap"
          description="Bölüm izlemek, yorum yapmak ve topluluğa katılmak XP ile Sakura kazandırır."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      ) : (
        <QuestList />
      )}
    </div>
  );
}
