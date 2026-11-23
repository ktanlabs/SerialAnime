import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { NewMessageSearch } from "@/components/messages/NewMessageSearch";
import { Page } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import { resolveConversationWithUsername } from "@/lib/community/messaging";

export const metadata: Metadata = { title: "Yeni sohbet", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Yeni sohbet.
 *
 * `?kullanici=` verilirse ad sunucuda konuşmaya çevrilir ve sohbet açılır (profildeki
 * "Mesaj" düğmesiyle aynı yol). Verilmezse kişi arama ekranı gösterilir — daha önce
 * bu düğme doğrudan listeye geri atıyordu.
 */
export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ kullanici?: string }> }) {
  const { kullanici } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  const username = kullanici?.trim().replace(/^@+/, "").toLowerCase();
  if (username) {
    const resolved = await resolveConversationWithUsername(user.id, username);
    if (resolved.ok) redirect(`/mesajlar/${resolved.conversationId}`);
    redirect(`/mesajlar/@${encodeURIComponent(username)}`);
  }

  return (
    <Page width="default" className="gap-4 py-4 sm:py-6">
      <header className="flex flex-col gap-3">
        <Link
          href="/mesajlar"
          className="press inline-flex h-10 w-fit items-center gap-1.5 rounded-full pr-3 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <span className="grid size-8 place-items-center rounded-full bg-card ring-1 ring-foreground/8">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </span>
          Mesajlar
        </Link>
        <div>
          <h1 className="display-title text-[2rem] sm:text-[2.4rem]">Yeni sohbet</h1>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Kişiyi bul, sohbeti aç. Mesajların yalnızca ikinize görünür.
          </p>
        </div>
      </header>

      <NewMessageSearch />
    </Page>
  );
}
