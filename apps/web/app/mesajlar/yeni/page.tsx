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
          className="press inline-flex h-11 w-fit items-center gap-1.5 rounded-full pr-3 text-[0.8125rem] font-semibold text-muted-foreground hover:text-foreground"
        >
          <span className="grid size-9 place-items-center rounded-full border border-foreground/15 bg-foreground/5 backdrop-blur-md">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </span>
          Mesajlar
        </Link>
        <div>
          <p className="kicker">Mesajlar</p>
          <h1 className="mt-2 font-secondary text-[1.6rem] font-bold tracking-[-0.035em] sm:text-4xl">Yeni sohbet</h1>
          <p className="mt-2 max-w-lg text-[0.8125rem] leading-relaxed text-muted-foreground sm:text-sm">
            Kişiyi bul, sohbeti aç. Mesajların yalnızca ikinize görünür.
          </p>
        </div>
      </header>

      <NewMessageSearch />
    </Page>
  );
}
