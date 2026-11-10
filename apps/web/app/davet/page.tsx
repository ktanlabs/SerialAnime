import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { InviteCard } from "@/components/invites/InviteCard";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Arkadaşını Davet Et", robots: { index: false, follow: false } };

export default async function InvitePage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Topluluk"
        title="Arkadaşını davet et"
        description="Davet bağlantını paylaş; arkadaşın katıldığında ikiniz de kredi kazanın."
      />
      {!user ? (
        <EmptyState
          icon={UserPlus}
          title="Davet bağlantını almak için giriş yap"
          description="Davetler hesabına bağlıdır."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      ) : (
        <InviteCard />
      )}
    </div>
  );
}
