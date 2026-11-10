import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui/kit";
import { PLANNED_PAGES } from "@/lib/core/routes";

// Yalnızca yol haritasındaki sayfalar üretilir; bilinmeyen adresler 404 verir.
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return Object.keys(PLANNED_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = PLANNED_PAGES[slug];
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    robots: { index: false, follow: false }, // içerik gelene kadar dizine girmesin
  };
}

export default async function PlannedPageRoute({ params }: PageProps) {
  const { slug } = await params;
  const page = PLANNED_PAGES[slug];
  if (!page) notFound();

  return (
    <div className="flex flex-col gap-5 py-8">
      <h1 className="font-display text-[2rem] font-bold leading-tight tracking-tight sm:text-4xl">{page.title}</h1>
      <EmptyState
        icon={Construction}
        title="Bu sayfa hazırlanıyor"
        description={page.description}
        action={<ButtonLink href="/" variant="secondary" size="sm">Ana sayfaya dön</ButtonLink>}
      />
    </div>
  );
}
