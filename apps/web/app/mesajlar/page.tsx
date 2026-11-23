import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { Page } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mesajlar — sohbet kabuğu.
 *
 * Sayfa başlığı istemci bileşeninin içinde: okunmamış sayısı sohbet listesiyle
 * birlikte gelir, iki ayrı istek gerekmez. Masaüstünde liste sakin bir sütunda
 * kalır; okuma genişliği sohbetin kendisine aittir.
 */
export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <Page width="default" className="gap-4 py-4 sm:py-6">
      <MessagesInbox userId={user.id} />
    </Page>
  );
}
