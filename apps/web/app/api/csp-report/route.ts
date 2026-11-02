export const dynamic = "force-dynamic";

const MAX_BODY = 8 * 1024;

/**
 * CSP ihlal raporlarını (`report-uri`) Vercel log'una tek satır olarak yazar; veritabanına yazmaz ve kimlik/IP
 * saklamaz. Yanıt her zaman 204'tür (anonim uç nokta; gövde sınırlı).
 */
export async function POST(request: Request) {
  const text = await request.text().catch(() => "");
  if (text.length > 0 && text.length <= MAX_BODY) {
    try {
      const parsed: unknown = JSON.parse(text);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const body = (first && typeof first === "object" ? (first as Record<string, unknown>) : {}) as Record<string, unknown>;
      const report = (typeof body["csp-report"] === "object" && body["csp-report"] !== null ? body["csp-report"] : (body.body ?? body)) as Record<string, unknown>;
      const field = (...keys: string[]) => {
        for (const key of keys) {
          const value = report[key];
          if (typeof value === "string" && value !== "") return value.slice(0, 200);
        }
        return "-";
      };
      console.warn(
        `[csp] ${field("effective-directive", "effectiveDirective", "violated-directive")} engellenen=${field("blocked-uri", "blockedURL")} sayfa=${field("document-uri", "documentURL")}`,
      );
    } catch {
      // Bozuk gövde yok sayılır.
    }
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
