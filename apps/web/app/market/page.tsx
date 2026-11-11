import type { Metadata } from "next";
import { ShoppingBag, Trophy } from "lucide-react";
import { MarketGrid } from "@/components/gamification/MarketGrid";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "XP Market" };
export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Kazan"
        title="XP Market"
        description="Görevlerden kazandığın kredilerle profil süslerini ve rozetleri aç."
        actions={
          user ? (
            <ButtonLink href="/gorevler" variant="secondary" size="sm" icon={Trophy}>
              Görevler
            </ButtonLink>
          ) : undefined
        }
      />
      {!user ? (
        <EmptyState
          icon={ShoppingBag}
          title="Market'i kullanmak için giriş yap"
          description="Krediler hesabına bağlıdır; giriş yaptıktan sonra satın alabilirsin."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      ) : (
        <MarketGrid />
      )}
    </div>
  );
}
