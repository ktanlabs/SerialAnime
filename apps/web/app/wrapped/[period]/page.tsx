import type { Metadata } from "next";
import Link from "next/link";
import { monthLabelTr } from "@serialanime/shared";
import { WrappedView } from "@/components/wrapped/WrappedView";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Wrapped", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ period: string }>;
}

export default async function WrappedPage({ params }: PageProps) {
  const { period } = await params;
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">{monthLabelTr(period)} Wrapped</h1>
      {!user ? (
        <p className="text-sm text-muted">
          Wrapped'ını görmek için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
      ) : (
        <WrappedView periodKey={period} />
      )}
    </div>
  );
}
