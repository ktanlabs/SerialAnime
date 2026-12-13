import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mesajlar — gelen kutusu.
 *
 * Mobilde tek panel liste (tam yükseklik). Masaüstünde liste sol sütunda durur; bu
 * sayfa sağ sütunda "bir sohbet seç" yönergesini gösterir.
 */
export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <>
      <div className="h-full lg:hidden">
        <MessagesInbox userId={user.id} mobile />
      </div>
      <div className="hidden h-full flex-col items-center justify-center gap-2 rounded-surface border bg-card px-6 text-center shadow-surface lg:flex">
        <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
          <MessageCircle className="size-5" />
        </span>
        <p className="text-base font-semibold">Bir sohbet seç</p>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Soldaki listeden bir kişiye dokun. Yeni sohbet için artı düğmesini kullan.
        </p>
      </div>
    </>
  );
}
