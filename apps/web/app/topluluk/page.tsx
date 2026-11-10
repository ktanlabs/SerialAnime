import type { Metadata } from "next";
import { Feed } from "@/components/community/Feed";
import { ButtonLink, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Topluluk"
        title="Akış"
        description="Takip ettiklerin ve tüm SerialAnime topluluğu."
        actions={
          <ButtonLink href="/topluluk-kurallari" variant="secondary" size="sm">
            Kurallar
          </ButtonLink>
        }
      />
      <Feed viewerId={user?.id ?? null} />
    </div>
  );
}
