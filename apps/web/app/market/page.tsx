import type { Metadata } from "next";
import Link from "next/link";
import { MarketGrid } from "@/components/gamification/MarketGrid";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "XP Market" };

export default async function MarketPage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">XP Market</h1>
      {!user ? (
        <p className="text-sm text-muted">
          Market&apos;i kullanmak için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
      ) : (
        <MarketGrid />
      )}
    </div>
  );
}
