import { NextResponse } from "next/server";
import { COMMUNITY, COOKIES, COPYRIGHT, PRIVACY, TERMS } from "@/lib/legal/documents";
import { jsonError } from "@/lib/core/http";

export const dynamic = "force-static";

const DOCUMENTS = {
  gizlilik: PRIVACY,
  sartlar: TERMS,
  "topluluk-kurallari": COMMUNITY,
  cerezler: COOKIES,
  dmca: COPYRIGHT,
} as const;

type Slug = keyof typeof DOCUMENTS;

/**
 * Uygulama içi yasal sayfalar. Metinler web ile aynı kaynaktan (`lib/legal/documents.ts`) gelir;
 * native ekran bunları kendi tipografisiyle çizer, tarayıcıya çıkmaz.
 */
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const document = DOCUMENTS[slug as Slug];
  if (!document) return jsonError("not_found", 404);
  return NextResponse.json(
    { slug, document },
    { headers: { "cache-control": "public, max-age=3600, s-maxage=3600" } },
  );
}
