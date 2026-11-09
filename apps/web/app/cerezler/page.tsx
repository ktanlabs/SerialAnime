import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { COOKIES } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Çerez Politikası",
  description: "Çerez ve tarayıcı depolaması kullanımımız.",
};

export default function Page() {
  return <LegalDocument doc={COOKIES} currentHref="/cerezler" />;
}
