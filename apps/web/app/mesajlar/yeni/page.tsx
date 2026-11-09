import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewConversationForm } from "@/components/messages/NewConversationForm";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Yeni mesaj", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ kullanici?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  const { kullanici } = await searchParams;
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Yeni mesaj</h1>
      <NewConversationForm initialUsername={kullanici ?? ""} />
    </div>
  );
}
