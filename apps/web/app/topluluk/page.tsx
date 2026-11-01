import type { Metadata } from "next";
import { Feed } from "@/components/community/Feed";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Topluluk</h1>
      <Feed viewerId={user?.id ?? null} />
    </div>
  );
}
