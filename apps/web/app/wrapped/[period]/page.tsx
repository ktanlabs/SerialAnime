import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { monthLabelTr } from "@serialanime/shared";
import { WrappedView } from "@/components/wrapped/WrappedView";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Wrapped", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ period: string }>;
}

export default async function WrappedPage({ params }: PageProps) {
  const { period } = await params;
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Aylık özet"
        title={`${monthLabelTr(period)} Wrapped`}
        description="İzleme alışkanlıkların, serilerin ve en çok izlediklerin."
        actions={
          user ? (
            <ButtonLink href="/profil" variant="secondary" size="sm">
              Profil
            </ButtonLink>
          ) : undefined
        }
      />
      {!user ? (
        <EmptyState
          icon={Sparkles}
          title="Wrapped'ını görmek için giriş yap"
          description="Aylık özetin, izleme verilerinden oluşturulur."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      ) : (
        <WrappedView periodKey={period} />
      )}
    </div>
  );
}
