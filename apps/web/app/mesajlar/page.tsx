import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader eyebrow="Hesap" title="Mesajlar" description="Uçtan uca şifreli konuşmaların." />
      <MessagesInbox userId={user.id} />
    </div>
  );
}
