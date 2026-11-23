import type { Metadata } from "next";
import { FollowConnectionsPage } from "@/components/profile/FollowConnectionsPage";

export const metadata: Metadata = { title: "Takipçiler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ username: string }>;
}

export default async function FollowersPage({ params }: PageProps) {
  const { username } = await params;
  return <FollowConnectionsPage username={username} direction="followers" />;
}
