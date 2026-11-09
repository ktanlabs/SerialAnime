import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Mesajlar</h1>
      <MessagesInbox userId={user.id} />
    </div>
  );
}
