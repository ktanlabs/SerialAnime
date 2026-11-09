import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { PRIVACY } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Gizlilik Politikası ve KVKK Aydınlatma Metni",
  description: "Kişisel verilerini nasıl işlediğimiz ve KVKK kapsamındaki hakların.",
};

export default function Page() {
  return <LegalDocument doc={PRIVACY} currentHref="/gizlilik" />;
}
