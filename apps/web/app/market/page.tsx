import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FEATURES } from "@serialanime/shared";
import { Palette, ShoppingBag, Trophy } from "lucide-react";
import { MarketGrid } from "@/components/gamification/MarketGrid";
import { ButtonLink, Page, PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Sakura Market" };
export const dynamic = "force-dynamic";

export default async function MarketPage() {
  if (!FEATURES.xpMarket) redirect("/profil");

  const user = await getSessionUser();

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Kazan ve kuşan"
        title="Sakura Market"
        description="Görevlerden kazandığın Sakura ile karakter çerçevesi, profil sahnesi, efekt, isim stili ve rütbe plaketi aç; hemen kuşan."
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
        <SignedOutCard
          icon={ShoppingBag}
          title="Market için giriş yap"
          description="Sakura bakiyen hesabına bağlıdır. Giriş yaptıktan sonra ürünleri açıp hemen kuşanabilirsin."
          bullets={[
            "Karakter çerçeveleri, profil sahneleri, efektler ve isim stilleri.",
            "Görevleri tamamlayarak her gün Sakura kazan.",
            "Açtığın süsler profilde ve gönderilerinde görünür.",
          ]}
          next="/market"
        />
      ) : (
        <MarketGrid avatarImage={user.image} displayName={user.name} />
      )}
    </Page>
  );
}
