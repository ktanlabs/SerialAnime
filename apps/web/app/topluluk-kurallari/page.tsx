import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { COMMUNITY } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Topluluk Kuralları",
  description: "Topluluğumuzda herkesin güvende olması için kurallar.",
};

export default function Page() {
  return <LegalDocument doc={COMMUNITY} currentHref="/topluluk-kurallari" />;
}
