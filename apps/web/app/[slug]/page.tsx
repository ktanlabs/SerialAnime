import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";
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
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">{page.title}</h1>
      <PhasePlaceholder title={page.title} description={page.description} phase={page.phase} />
    </div>
  );
}
