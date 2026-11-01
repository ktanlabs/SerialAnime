import type { Metadata } from "next";
import Link from "next/link";
import { QuestList } from "@/components/gamification/QuestList";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Görevler" };

export default async function QuestsPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Görevler</h1>
      {!user ? (
        <p className="text-sm text-muted">
          Görevlerini görmek için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
      ) : (
        <QuestList />
      )}
    </div>
  );
}
