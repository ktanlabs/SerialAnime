import type { Metadata } from "next";
import Link from "next/link";
import { InviteCard } from "@/components/invites/InviteCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Arkadaşını Davet Et", robots: { index: false, follow: false } };

export default async function InvitePage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Arkadaşını Davet Et</h1>
      {!user ? (
        <p className="text-sm text-muted">
          Davet bağlantını almak için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
      ) : (
        <InviteCard />
      )}
    </div>
  );
}
