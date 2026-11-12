import type { Metadata } from "next";
import { Palette, ShoppingBag, Trophy } from "lucide-react";
import { MarketGrid } from "@/components/gamification/MarketGrid";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Sakura Market" };
export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Kazan ve kuşan"
        title="Sakura Market"
        description="Görevlerden kazandığın Sakura ile avatar çerçevesi, profil kapağı ve isim efekti aç; hemen kuşan."
        actions={
          user ? (
            <>
              <ButtonLink href="/ayarlar?bolum=profil" variant="secondary" size="sm" icon={Palette}>
                Vitrin
              </ButtonLink>
              <ButtonLink href="/gorevler" size="sm" icon={Trophy}>
                Görevler
              </ButtonLink>
            </>
          ) : undefined
        }
      />
      {!user ? (
        <EmptyState
          icon={ShoppingBag}
          title="Market'i kullanmak için giriş yap"
          description="Sakura bakiyen hesabına bağlıdır; giriş yaptıktan sonra satın alabilir ve kuşanabilirsin."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      ) : (
        <MarketGrid avatarImage={user.image} displayName={user.name} />
      )}
    </div>
  );
}
