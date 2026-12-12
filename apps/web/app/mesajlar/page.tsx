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
 * Mobilde tek panel liste. Masaüstünde liste sol sütunda durur; bu sayfa sağ
 * sütunda "bir sohbet seç" yönergesini gösterir.
 */
export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <>
      <div className="lg:hidden">
        <MessagesInbox userId={user.id} />
      </div>
      <div className="hidden min-h-[60vh] flex-col items-center justify-center gap-3 rounded-surface border bg-card px-6 py-16 text-center shadow-surface lg:flex">
        <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
          <MessageCircle className="size-6" />
        </span>
        <p className="text-lg font-semibold">Bir sohbet seç</p>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Soldaki listeden bir kişiye dokun. Yeni bir sohbet için artı düğmesini kullan.
        </p>
      </div>
    </>
  );
}
