import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { monthKeyFor, monthLabelTr, previousMonthKey } from "@serialanime/shared";
import { WrappedView } from "@/components/wrapped/WrappedView";
import { ButtonLink, PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Wrapped", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

interface PageProps {
  params: Promise<{ period: string }>;
  searchParams: Promise<{ ornek?: string }>;
}

export default async function WrappedPage({ params, searchParams }: PageProps) {
  const { period } = await params;
  const { ornek } = await searchParams;
  if (!PERIOD_RE.test(period)) notFound();

  const wantsDemo = ornek === "1";

  const user = await getSessionUser();
  const now = new Date();
  const currentKey = monthKeyFor(now);
  const isCurrentMonth = period === currentKey;

  // Son üç ay + içinde bulunulan ay: kimse geçmişe doğru sonsuz gezinmesin.
  const months = Array.from({ length: 4 }, (_, offset) => {
    const key = monthKeyFor(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)));
    return { key, label: monthLabelTr(key), current: key === currentKey };
  });

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow={isCurrentMonth ? "Devam eden ay" : "Aylık özet"}
        title={`${monthLabelTr(period)} Wrapped`}
        description={
          isCurrentMonth
            ? "Bu ay şu ana kadar izlediklerin. Ay bitince özet sabitlenir."
            : "İzleme alışkanlıkların, serilerin ve en çok izlediklerin — kaydırarak gez."
        }
        actions={
          user ? (
            <ButtonLink href="/profil" variant="secondary" size="sm">
              Profilim
            </ButtonLink>
          ) : undefined
        }
      />

      {user ? (
        <div className="rail -mx-4 gap-2 px-4 sm:-mx-5 sm:px-5">
          {months.map((month) => {
            const selected = month.key === period;
            return (
              <Link
                key={month.key}
                href={`/wrapped/${month.key}`}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                  selected ? "bg-accent text-accent-fg shadow-sm" : "border border-line bg-surface text-muted hover:text-fg",
                )}
              >
                {month.current ? "Bu ay" : month.label}
              </Link>
            );
          })}
        </div>
      ) : null}

      {!user && !wantsDemo ? (
        <div className="flex flex-col gap-3">
          <SignedOutCard
            icon={Sparkles}
            title="Wrapped'ın için giriş yap"
            description="Aylık özetin, izleme kayıtlarından otomatik oluşur: kaç bölüm, kaç saat, hangi tür ve hangi seriler."
            bullets={[
              "Kaydırmalı, animasyonlu bir özet; istersen kart olarak indir.",
              "En çok izlediğin seriler ve en aktif günün.",
              "İstersen profilinde herkese açık paylaş.",
            ]}
            next={`/wrapped/${previousMonthKey()}`}
          />
          <Link
            href={`/wrapped/${period}?ornek=1`}
            className="self-start text-sm font-semibold text-accent hover:underline"
          >
            Giriş yapmadan örnek Wrapped&apos;ı gör →
          </Link>
        </div>
      ) : (
        <WrappedView periodKey={period} isCurrentMonth={isCurrentMonth} forceDemo={!user && wantsDemo} />
      )}
    </div>
  );
}
