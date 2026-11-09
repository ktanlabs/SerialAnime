import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConversationThread } from "@/components/messages/ConversationThread";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Sohbet", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  return (
    <div className="py-5">
      <ConversationThread conversationId={id} userId={user.id} />
    </div>
  );
}
