import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { TERMS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Kullanım Şartları",
  description: "SerialAnime'yi kullanırken geçerli kurallar.",
};

export default function Page() {
  return <LegalDocument doc={TERMS} currentHref="/sartlar" />;
}
