import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { Callout, PageHeader } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Mesajlar"
        description="Sohbetlerin uçtan uca şifreli — sunucu içeriği okuyamaz."
      />
      <Callout icon={ShieldCheck} className="hidden sm:flex">
        Birine yazmak için profilindeki <strong className="font-semibold text-fg">Mesaj</strong> düğmesini kullan.
        Sohbet <span className="whitespace-nowrap font-mono text-xs">/mesajlar/@kullanıcı</span> adresinde açılır.
      </Callout>
      <MessagesInbox userId={user.id} />
    </div>
  );
}
